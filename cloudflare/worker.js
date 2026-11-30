import { DurableObject } from 'cloudflare:workers';
import courses from '../build/cloudflare/catalog.json';
import { createLearningStore, schema } from '../app/learning-store.js';
import { handleRequest } from '../app/routes.js';

const catalog = new Map(courses);

export class StrataStorage extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const { sql } = ctx.storage;
    sql.exec(schema);
    this.store = createLearningStore({
      run: (statement, ...params) => sql.exec(statement, ...params),
      one: (statement, ...params) => sql.exec(statement, ...params).toArray()[0],
      all: (statement, ...params) => sql.exec(statement, ...params).toArray(),
      transaction: (fn) => ctx.storage.transactionSync(fn),
    });
  }

  fetch(request) {
    return handleRequest(request, {
      store: this.store,
      catalog,
      publicOrigin: new URL(request.url).origin,
      address: request.headers.get('CF-Connecting-IP') ?? 'unknown',
    });
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      url.protocol = 'https:';
      return Response.redirect(url, 308);
    }
    // Keep this name stable across deployments. All accounts share this SQLite database.
    return env.STRATA.getByName('strata').fetch(request);
  },
};
