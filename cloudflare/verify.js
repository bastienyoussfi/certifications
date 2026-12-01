import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from '@playwright/test';
import { unstable_dev } from 'wrangler';
import { loadCatalog, coursePath, modulePath, startPath } from '../app/catalog.js';

const directory = await mkdtemp(join(tmpdir(), 'strata-cloudflare-'));
const catalog = loadCatalog();
const course = catalog.get('databricks-data-engineer-associate');
const architect = catalog.get('anthropic-claude-certified-architect-foundations');
const lesson = course.modules[0];
const exam = course.exams[0];
const email = 'local-worker@example.test';
const password = 'locally tested passphrase';
const start = () => unstable_dev('cloudflare/worker.js', {
  config: 'wrangler.jsonc',
  local: true,
  inferOriginFromRoutes: false,
  localProtocol: 'https',
  port: 0,
  persistTo: directory,
  logLevel: 'error',
  experimental: { disableExperimentalWarning: true, disableDevRegistry: true },
});
let worker;
const origin = () => 'https://127.0.0.1:' + worker.port;
const learner = await request.newContext({ ignoreHTTPSErrors: true });
const visitor = await request.newContext({ ignoreHTTPSErrors: true });
let csrf;

async function visit(path, status = 200, client = learner) {
  const result = await client.get(origin() + path, { maxRedirects: 0 });
  assert.equal(result.status(), status, 'GET ' + path);
  const html = await result.text();
  if (client === learner) csrf = html.match(/name="csrf" value="([^"]+)"/)?.[1] ?? csrf;
  return html;
}

async function post(path, fields, status = 303, formOrigin = origin()) {
  const result = await learner.post(origin() + path, {
    form: { csrf, ...fields },
    headers: { origin: formOrigin },
    maxRedirects: 0,
  });
  assert.equal(result.status(), status, 'POST ' + path);
  return result.headers().location;
}

try {
  worker = await start();
  const css = await visitor.get(origin() + '/assets/app.css');
  assert.equal(css.status(), 200);
  assert.match(css.headers()['content-type'], /text\/css/);
  assert.match(css.headers()['cache-control'], /public/);
  assert.equal(css.headers()['set-cookie'], undefined);
  const image = await visitor.get(origin() + '/screenshots/compute-tabs.png');
  assert.equal(image.status(), 200);
  assert.match(image.headers()['content-type'], /image\/png/);
  for (const [path, type] of [
    ['/assets/clf-c02-exam-format.png', 'image/png'],
    ['/screenshots/compute-tabs-320.webp', 'image/webp'],
  ]) {
    const response = await visitor.get(origin() + path);
    assert.equal(response.status(), 200, path);
    assert.equal(response.headers()['content-type'], type, path);
    assert.ok((await response.body()).length > 1000, path);
  }
  for (const method of ['GET', 'HEAD']) {
    const redirect = await visitor.fetch(origin() + '/exams/?provider=AWS', { method, maxRedirects: 0 });
    assert.equal(redirect.status(), 308);
    assert.equal(redirect.headers().location, '/exams?provider=AWS');
    const empty = await visitor.fetch(origin() + '/courses/sql-querying-with-sqlite/exams', { method });
    assert.equal(empty.status(), 404);
    if (method === 'GET') assert.match(await empty.text(), /name="robots" content="noindex/);
    else assert.equal((await empty.body()).length, 0);
  }
  const editorial = await visitor.get(origin() + '/editorial');
  assert.equal(editorial.status(), 200);
  assert.equal(editorial.headers()['set-cookie'], undefined);
  assert.match(await editorial.text(), /AboutPage/);
  for (const path of ['/catalog.json', '/data/strata.sqlite', coursePath(course) + '/modules/' + lesson.id + '.json']) {
    await visit(path, 404, visitor);
  }
  assert.ok((await visit('/sitemap.xml')).includes(origin() + modulePath(course, lesson)));
  const filtered = await visit('/courses?provider=Anthropic&type=Certification+prep');
  assert.ok(filtered.includes(coursePath(architect)) && !filtered.includes(coursePath(course)));
  assert.ok((await visit(modulePath(architect, architect.modules[0]))).includes('CCAR-F'));
  await visit('/account/register');
  const [session] = (await learner.storageState()).cookies;
  assert.equal(session.name, '__Host-strata');
  assert.ok(session.secure && session.httpOnly && session.sameSite === 'Lax');
  await post('/account/register', { email, password }, 403, 'https://other.example');
  await post('/account/register', { email, password });
  await visit(modulePath(course, lesson));
  await post(modulePath(course, lesson) + '/complete', {});
  const quiz = await post(startPath(course, 'quiz', lesson), {});
  await visit(quiz, 404, visitor);
  for (const index of lesson.questions.keys()) {
    await post(quiz, { index, answer: 0, go: 'check' });
    await post(quiz, { index, go: index + 1 === lesson.questions.length ? 'submit' : index + 1 });
  }
  assert.match(await visit(quiz), /Answer review/);

  const attempt = await post(startPath(course, 'exam', exam), {});
  await post(attempt, { index: 0, answer: 1, go: 'save' }, 204);
  await worker.stop();
  worker = undefined;
  worker = await start();

  assert.ok((await visit('/account')).includes(email));
  assert.match(await visit('/progress'), /1 of \d+ modules completed/);
  assert.match(await visit(quiz), /Answer review/);
  assert.match(await visit(attempt), /value="1" checked/);
  for (const index of exam.questions.keys()) {
    await post(attempt, { index, answer: 1, go: index + 1 === exam.questions.length ? 'confirm' : index + 1 });
  }
  assert.ok((await visit(attempt + '?confirm=1')).includes('answered ' + exam.questions.length + ' of ' + exam.questions.length));
  await post(attempt, { index: exam.questions.length - 1, go: 'submit' });
  assert.match(await visit(attempt), /Results by objective/);
  await post('/account/logout', {});
  await visit(attempt, 404);
  await visit('/account/login');
  await post('/account/login', { email, password });
  const progress = await visit('/progress');
  assert.ok(progress.includes(attempt) && progress.includes(quiz));
  console.log('Worker verified over HTTPS. Sessions, lesson completion, quiz results and the autosaved exam survived a runtime restart. Completed all ' + exam.questions.length + ' exam questions.');
} finally {
  await learner.dispose();
  await visitor.dispose();
  await worker?.stop();
  await rm(directory, { recursive: true, force: true });
}
