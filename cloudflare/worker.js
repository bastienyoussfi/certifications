import { DurableObject } from 'cloudflare:workers';
import courses from '../build/cloudflare/catalog.json';
import { createLearningStore, schema } from '../app/learning-store.js';
import { handleRequest } from '../app/routes.js';

const catalog = new Map(courses);
const primaryDomain = 'letsgetcertified.com';

export class StrataStorage extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const { sql } = ctx.storage;
    sql.exec(schema);
    if (env.LEARNING_METRICS) {
      const increment = env.LEARNING_METRICS.prepare(`
        INSERT INTO daily_learning_counts (day_utc, event, landing_path, destination_path, referral)
        VALUES (date('now'), ?, ?, ?, ?)
        ON CONFLICT (day_utc, event, landing_path, destination_path, referral)
        DO UPDATE SET event_count = event_count + 1
      `);
      this.recordMetric = ({ event, source, target, referral = 'unattributed' }) => {
        const write = increment.bind(event, source, target, referral).run();
        ctx.waitUntil(write.catch(() => console.warn('D1 learning counter write failed')));
      };
    }
    this.store = createLearningStore({
      run: (statement, ...params) => sql.exec(statement, ...params),
      one: (statement, ...params) => sql.exec(statement, ...params).toArray()[0],
      all: (statement, ...params) => sql.exec(statement, ...params).toArray(),
      transaction: (fn) => ctx.storage.transactionSync(fn),
    });
  }

  fetch(request) {
    const url = new URL(request.url);
    return handleRequest(request, {
      store: this.store,
      catalog,
      recordMetric: this.recordMetric,
      publicOrigin: url.origin,
      canonicalOrigin: url.hostname === 'strata.bastienyoussfi.workers.dev' ? 'https://' + primaryDomain : undefined,
      address: request.headers.get('CF-Connecting-IP') ?? 'unknown',
    });
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'www.' + primaryDomain) {
      url.hostname = primaryDomain;
      url.protocol = 'https:';
      return Response.redirect(url, 308);
    }
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      url.protocol = 'https:';
      return Response.redirect(url, 308);
    }
    // IndexNow verifies site ownership by fetching this exact text file at the host root.
    if (env.INDEXNOW_KEY && url.pathname === '/' + env.INDEXNOW_KEY + '.txt'
        && (request.method === 'GET' || request.method === 'HEAD')) {
      return new Response(request.method === 'HEAD' ? null : env.INDEXNOW_KEY, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' },
      });
    }
    // Keep this name stable across deployments. All accounts share this SQLite database.
    return env.STRATA.getByName('strata').fetch(request);
  },
};
