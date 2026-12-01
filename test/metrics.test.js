import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../app/http.js';

const course = '/courses/microsoft-azure-data-fundamentals';
const source = '/guides/microsoft-azure-data-fundamentals/study-plan';
const sample = '/guides/microsoft-azure-data-fundamentals/practice-questions';
const lesson = course + '/modules/relational-design';

async function serve(t, recordMetric) {
  const server = createApp({ database: ':memory:', recordMetric });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server[Symbol.asyncDispose]());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const get = (path, headers) => fetch(origin + path, { headers, redirect: 'manual' });
  const post = (path, fields, headers) => fetch(origin + path, {
    method: 'POST', headers: { origin, ...headers }, body: new URLSearchParams(fields), redirect: 'manual',
  });
  return { get, post };
}

test('measurement is optional, respects privacy signals and accepts only public catalog paths and browser interaction types', async t => {
  const disabled = await serve(t);
  assert.doesNotMatch(await (await disabled.get(source)).text(), /learning-metrics\.js/);
  assert.equal((await disabled.post('/learning-metrics', {})).status, 404);
  const events = [];
  const { get, post } = await serve(t, event => events.push(event));
  const event = { event: 'sample_click', source, target: sample };
  const header = { 'x-learning-metric': '1' };
  assert.match(await (await get(source)).text(), /learning-metrics\.js/);
  for (const privacy of [{ dnt: '1' }, { 'sec-gpc': '1' }]) {
    assert.doesNotMatch(await (await get(source, privacy)).text(), /learning-metrics\.js/);
    assert.equal((await post('/learning-metrics', event, { ...header, ...privacy })).status, 404);
  }
  for (const privatePath of ['/account/login', '/progress', '/attempts/bad', '/editorial']) {
    assert.doesNotMatch(await (await get(privatePath)).text(), /learning-metrics\.js/);
  }
  assert.equal((await post('/learning-metrics', event, { ...header, origin: 'https://other.example' })).status, 403);
  assert.equal((await post('/learning-metrics', event, {})).status, 403);
  for (const bad of [ { source: source + '?q=private' }, { source: '/attempts/private' }, { target: '/guides/unknown/practice-questions' },
    { target: lesson }, { referral: 'https://other.example/private' }, { event: 'mock_start' }, { event: 'first_lesson_complete' }, { extra: 'untrusted' } ]) {
    await post('/learning-metrics', { ...event, ...bad }, header);
  }
  assert.deepEqual(events, []);
  const res = await post('/learning-metrics', event, header);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('set-cookie'), null);
  assert.deepEqual(events, [event]);
});

test('learning conversions follow committed activity once across retries and ignore sink failures', async t => {
  const events = [];
  const { get, post } = await serve(t, point => {
    events.push(point);
    if (point.event === 'mock_start') throw Error('unavailable');
    return Promise.reject(Error('offline'));
  });
  const page = await get(lesson);
  const cookie = page.headers.get('set-cookie').split(';')[0];
  const csrf = (await page.text()).match(/name="csrf" value="([^"]+)"/)[1];
  const fields = { csrf, learning_source: source };
  const start = course + '/exam/designing-a-data-platform/start';
  assert.equal((await post(start, { ...fields, csrf: 'invalid' }, { cookie })).status, 403);
  const attempts = await Promise.all([post(start, fields, { cookie }), post(start, fields, { cookie })]);
  assert.ok(attempts.every(res => res.status === 303));
  assert.equal(attempts[0].headers.get('location'), attempts[1].headers.get('location'));
  for (const path of [lesson, lesson, course + '/modules/data-shapes']) {
    assert.equal((await post(path + '/complete', fields, { cookie })).status, 303);
  }
  // A new different paper with a suppressed request still starts without contributing a data point.
  assert.equal((await post(course + '/exam/operations-and-analytics/start', fields, { cookie, dnt: '1' })).status, 303);
  assert.deepEqual(events, [{ event: 'mock_start', source, target: course + '/exams' },
    { event: 'first_lesson_complete', source, target: lesson }]);
});
