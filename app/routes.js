import { loadingScriptHash } from './loading.js';
import { coursePath, modulePath, entriesFor } from './course-paths.js';
import { encodePassword, passwordMatches, Problem } from './learning-store.js';
import { guideEntries, guidePage, guideRoot, guidesDirectory } from './guides.js';
import { labsPage } from './discovery.js';
import { editorialPage } from './editorial.js';
import { learningMetrics } from './metrics.js';
import { coursePage, lessonPage, library } from './courses.js';
import { accountPage, assessmentPage, dashboard } from './learner.js';
import { attemptPath, brand, button, editorialPath, esc, layout } from './ui.js';

const assetTypes = {
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};
const missing = () => {
  throw new Problem(404, 'We couldn’t find that page.');
};
const check = (ok, message) => {
  if (!ok) throw new Problem(400, message);
};
const localPath = (value) =>
  /^\/(?!\/)[a-zA-Z0-9/_-]*(?:#[a-zA-Z0-9_-]+)?$/.test(value || '') ? value : '/progress';
function readCookie(req, name) {
  return req.headers.get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(name + '='))
    ?.slice(name.length + 1);
}
async function readForm(req, maximum = 16384) {
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/x-www-form-urlencoded')
    throw new Problem(415, 'Submit this form from the study app.');
  const chunks = [];
  let length = 0;
  for await (const chunk of req.body ?? []) {
    length += chunk.length;
    if (length > maximum) throw new Problem(413, 'This form is too large.');
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

export async function handleRequest(req, { store, catalog, publicOrigin, canonicalOrigin, address, readAsset, recordMetric }) {
  const headers = new Headers();
  const secure = publicOrigin?.startsWith('https://');
  const cookieName = secure ? '__Host-strata' : 'strata';
  const cookie = (value, age = 2592000) =>
    headers.set(
      'Set-Cookie',
      `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`,
    );
  const preference = readCookie(req, 'strata-theme');
  const theme = ['light', 'dark'].includes(preference) ? preference : 'system';
  const ctx = { session: null, path: '/', origin: canonicalOrigin ?? publicOrigin ?? '', theme };
  const send = (status, content, type = 'text/html; charset=utf-8') => {
    headers.set('Content-Type', type);
    const body = req.method === 'HEAD' || status === 204 ? null : content;
    return new Response(body, { status, headers });
  };
  const redirect = (url, status = 303) => {
    headers.set('Location', url);
    return new Response(null, { status, headers });
  };
  try {
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    headers.set('X-Frame-Options', 'DENY');
    headers.set(
      'Content-Security-Policy',
      `default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self' 'sha256-${loadingScriptHash}'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
    );
    headers.set('Cache-Control', 'private, no-store');
    if (!['GET', 'POST', 'HEAD'].includes(req.method)) {
      headers.set('Allow', 'GET, HEAD, POST');
      throw new Problem(405, 'Method unavailable.');
    }
    if (!ctx.origin) {
      const host = req.headers.get('host');
      check(/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::\d{1,5})?$/i.test(host ?? ''), 'Invalid host.');
      ctx.origin = 'http://' + host;
    }
    const requestOrigin = publicOrigin ?? ctx.origin;
    const url = new URL(req.url, requestOrigin);
    const path = (ctx.path = url.pathname);
    ctx.hasGuides = [...catalog.values()].some(course => course.preparation);
    const post = req.method === 'POST';
    const metrics = learningMetrics(catalog, recordMetric, req.headers);
    if (path === '/learning-metrics') {
      if (!metrics || !post) return send(404, '', 'text/plain');
      if (req.headers.get('X-Learning-Metric') !== '1' || req.headers.get('Origin') !== requestOrigin)
        return send(403, '', 'text/plain');
      metrics.interaction(await readForm(req, 1024));
      return send(204, '', 'text/plain');
    }
    if (req.method === 'GET') ctx.metricPage = metrics?.page(path);
    if (!post && (['/exams/', '/labs/', editorialPath + '/'].includes(path) || /^\/(?:courses|guides)(?:\/[a-z0-9-]+)*\/$/.test(path))) {
      return redirect(path.slice(0, -1) + url.search, 308);
    }
    const asset = path.match(
      /^\/(assets|screenshots)\/([a-zA-Z0-9_-]+(\.(?:css|svg|js|png|jpe?g|webp)))$/,
    );
    if (asset && !post) {
      const body = await readAsset?.(asset[1], asset[2]);
      if (body == null) return missing();
      headers.set('Cache-Control', 'public, max-age=3600');
      return send(200, body, assetTypes[asset[3]]);
    }
    if (!post && path === '/')
      return redirect(
        catalog.size === 1 ? coursePath([...catalog.values()][0]) : '/courses',
        302,
      );
    if (!post && ['/robots.txt', '/sitemap.xml', '/llms.txt'].includes(path))
      headers.set('Cache-Control', 'public, max-age=300');
    if (!post && path === '/robots.txt')
      return send(
        200,
        `User-agent: *\nDisallow: /account\nDisallow: /attempts\nDisallow: /progress\nSitemap: ${ctx.origin}/sitemap.xml\n`,
        'text/plain; charset=utf-8',
      );
    if (!post && path === '/llms.txt') {
      const lines = [
        '# ' + brand, '',
        '> Free independent study guides, lessons, quizzes and mock exams. Consult the certification provider for current exam requirements.', '',
        '## Study guides', '',
      ];
      for (const course of catalog.values()) {
        const base = ctx.origin + coursePath(course);
        lines.push(`- [${course.title}](${base}) — ${course.version}. ${course.description} [Sources](${base}/resources).`);
      }
      const guides = guideEntries(catalog);
      if (guides.length) {
        lines.push('', '## Certification preparation', '', `- [All preparation guides](${ctx.origin}${guideRoot})`);
        for (const guide of guides) lines.push(`- [${guide.title}](${ctx.origin}${guide.path})`);
      }
      lines.push('', '## Directories', '', `- [Editorial policy and corrections](${ctx.origin}${editorialPath})`, `- [Course library](${ctx.origin}/courses)`,
        `- [Mock exams](${ctx.origin}/exams)`, `- [Hands-on labs](${ctx.origin}/labs)`, `- [All public study pages](${ctx.origin}/sitemap.xml)`, '');
      return send(200, lines.join('\n'), 'text/plain; charset=utf-8');
    }
    if (!post && path === '/sitemap.xml') {
      const guides = guideEntries(catalog);
      const pages = new Map(['/courses', '/exams', '/labs', editorialPath].map(path => [path, null]));
      if (guides.length) pages.set(guideRoot, null);
      for (const guide of guides) pages.set(guide.path, guide.modified);
      for (const course of catalog.values()) {
        const base = coursePath(course);
        pages.set(base, null);
        if (course.exams.length) pages.set(base + '/exams', null);
        pages.set(base + '/resources', null);
        for (const lesson of course.modules) pages.set(modulePath(course, lesson), lesson.modified);
      }
      return send(
        200,
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...pages].map(([path, modified]) => `<url><loc>${esc(ctx.origin + path)}</loc>${modified ? `<lastmod>${esc(modified)}</lastmod>` : ''}</url>`).join('')}</urlset>`,
        'application/xml; charset=utf-8',
      );
    }
    store.cleanup();
    let secret = readCookie(req, cookieName);
    ctx.session = store.getSession(secret);
    if (!post && path === '/labs') return send(200, labsPage(ctx, catalog));
    if (!post && path === editorialPath) return send(200, editorialPage(ctx, catalog));
    if (!post && (path === guideRoot || path.startsWith(guideRoot + '/'))) {
      const guides = guideEntries(catalog);
      if (!guides.length) return missing();
      if (path === guideRoot) return send(200, guidesDirectory(ctx, guides));
      const entry = guides.find(guide => guide.path === path) ?? missing();
      return send(200, guidePage(ctx, entry, guides));
    }
    if (!ctx.session) {
      if (post) throw new Problem(403, 'Your session expired. Reload the page and try again.');
      secret = store.guest();
      cookie(secret);
      ctx.session = store.getSession(secret);
    }
    const who = ctx.session.id;
    let fields;
    if (post) {
      fields = await readForm(req);
      const origin = req.headers.get('origin');
      if ((origin && origin !== requestOrigin) || fields.get('csrf') !== ctx.session.csrf)
        throw new Problem(403, 'Please reload the form and try again.');
    }
    const match = path.match(/^\/account\/(login|register)$/);
    if (match) {
      const mode = match[1];
      const next = localPath((post ? fields : url.searchParams).get('next'));
      if (ctx.session.email) return redirect('/account');
      if (!post) return send(200, accountPage(ctx, mode, next));
      const email = String(fields.get('email') ?? '')
        .trim()
        .toLowerCase();
      const password = fields.get('password') ?? '';
      try {
        store.limit('ip:' + address);
        check(
          email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
          'Enter a valid email address.',
        );
        check(password && password.length <= 256, 'Enter a password of up to 256 characters.');
        let fresh;
        if (mode === 'register') {
          check(password.length >= 12, 'Choose a password of at least 12 characters.');
          fresh = store.register(who, email, await encodePassword(password), secret);
        } else {
          store.limit('email:' + email);
          const account = store.findAccount(email);
          if (!(await passwordMatches(password, account?.password)))
            throw new Problem(401, 'The email or password is incorrect.');
          fresh = store.login(who, account.id, secret);
        }
        cookie(fresh);
        return redirect(next);
      } catch (error) {
        if (!(error instanceof Problem)) throw error;
        return send(error.status, accountPage(ctx, mode, next, error.message, email));
      }
    }
    if (path === '/account/logout' && post) {
      store.logout(secret);
      cookie('', 0);
      return redirect('/');
    }
    if (path === '/account' && !post)
      return ctx.session.email ? send(200, accountPage(ctx)) : redirect('/account/login');
    if (!post && path === '/progress')
      return send(200, dashboard(ctx, catalog, store.progress(who)));
    if (!post && ['/courses', '/exams'].includes(path))
      return send(200, library(ctx, catalog, store.progress(who), path === '/exams', url.searchParams));
    const attempt = path.match(/^\/attempts\/([0-9a-f]{32})$/);
    if (attempt) {
      if (!post) {
        const row = store.attempt(attempt[1], who);
        return send(
          200,
          assessmentPage(
            ctx,
            catalog.get(row.course) ?? missing(),
            row,
            url.searchParams.has('confirm'),
          ),
        );
      }
      const index = fields.get('index'),
        destination = fields.get('go'),
        choices = fields.getAll('answer');
      const multiple = fields.has('multiple');
      check(
        /^\d+$/.test(index ?? '') &&
          /^(?:\d+|save|check|confirm|submit)$/.test(destination ?? '') &&
          choices.every(value => /^\d+$/.test(value)) && (multiple || choices.length <= 1),
        'Invalid question selection.',
      );
      if (destination === 'check' && !choices.length)
        throw new Problem(400, 'Select an answer first.');
      const row = store.attempt(attempt[1], who, {
        index: Number(index),
        answer: multiple ? choices.map(Number) : choices.length ? Number(choices[0]) : null,
        goto: /^\d+$/.test(destination) ? Number(destination) : Number(index),
        submit: destination === 'submit',
        saveOnly: destination === 'save',
      });
      if (destination === 'save') return send(row.finished ? 409 : 204, '', 'text/plain');
      if (row.finished || row.kind === 'quiz') return redirect(path);
      if (destination === 'confirm') return redirect(path + '?confirm=1');
      return redirect(path + '#question');
    }
    const route = path.match(/^\/courses\/([a-z0-9-]+)(?:\/(.*))?$/);
    if (!route) return missing();
    const course = catalog.get(route[1]) ?? missing();
    const rest = route[2] ?? '';
    if (!post && rest === 'exams' && !course.exams.length) return missing();
    if (!post && ['', 'exams', 'resources'].includes(rest))
      return send(200, coursePage(ctx, course, store.progress(who), rest || 'curriculum'));
    const lesson = rest.match(/^modules\/([a-z0-9-]+)(\/complete)?$/);
    if (lesson) {
      const mod = course.modules.find((m) => m.id === lesson[1]) ?? missing();
      if (lesson[2] && post) {
        const firstCompletion = metrics?.conversion('first_lesson_complete', fields, modulePath(course, mod));
        store.complete(who, course.id, mod.id, firstCompletion);
        return redirect(modulePath(course, mod) + '#practice');
      }
      if (!lesson[2] && !post)
        return send(200, lessonPage(ctx, course, mod, store.progress(who)));
    }
    const start = rest.match(/^(quiz|exam)\/([a-z0-9-]+)\/start$/);
    if (start && post) {
      const entry = entriesFor(course, start[1]).find((e) => e.id === start[2]) ?? missing();
      const newExam = start[1] === 'exam' ? metrics?.conversion('mock_start', fields, coursePath(course) + '/exams') : undefined;
      return redirect(attemptPath(store.start(who, course, start[1], entry, newExam)));
    }
    missing();
  } catch (error) {
    if (!(error instanceof Problem)) console.error(error);
    const status = error.status ?? 500;
    const message = error.status
      ? error.message
      : 'The page could not be loaded. Try again shortly.';
    return send(
      status,
      layout(ctx, {
        title: status === 404 ? 'Page not found' : 'Unable to continue',
        description: message,
        content: `<div class="inner directory"><h1>${status === 404 ? 'Page not found' : 'Unable to continue'}</h1><p>${esc(message)}</p>${button('Course library', '/courses')}</div>`,
      }),
    );
  }
}
