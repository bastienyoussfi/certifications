import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { Readable } from 'node:stream';
import { createApp } from '../app/http.js';
import comparisons from '../guides/comparisons.json' with { type: 'json' };
import { loadCatalog, coursePath, modulePath, startPath } from '../app/catalog.js';

// Drive the HTTP handler with isolated cookie jars and real SQLite, without opening a network port.
const catalog = loadCatalog();
const course = catalog.get('databricks-data-engineer-associate');
const mod = course.modules[0];
const overview = coursePath(course);
const lesson = modulePath(course, mod);
const origin = 'https://study.example';

function fixture(t, courses = catalog) {
  const folder = mkdtempSync(join(tmpdir(), 'strata-test-'));
  const path = join(folder, 'test.sqlite');
  let server;
  function restart() {
    if (server) server.emit('close');
    server = createApp({ database: path, publicOrigin: origin, catalog: courses });
  }
  restart();
  t.after(() => {
    server.emit('close');
    rmSync(folder, { recursive: true, force: true });
  });
  function client(theme) {
    let cookie = '',
      csrf;
    return async function request(url, fields, headers = {}) {
      const input =
        fields === undefined ? null : new URLSearchParams({ csrf, ...fields }).toString();
      const req = Readable.from(input === null ? [] : [Buffer.from(input)]);
      Object.assign(req, {
        url,
        method: input === null ? 'GET' : 'POST',
        socket: { remoteAddress: 'test' },
        headers: {
          cookie: [cookie, theme && 'strata-theme=' + theme].filter(Boolean).join('; '),
          host: 'study.example',
          origin,
          'content-type': 'application/x-www-form-urlencoded',
          ...headers,
        },
      });
      const response = {
        headers: {},
        setHeader(key, value) {
          this.headers[key] = value;
        },
        writeHead(status, extra) {
          this.status = status;
          Object.assign(this.headers, extra);
        },
        end(body = '') {
          this.body = body.toString();
        },
      };
      await server.listeners('request')[0](req, response);
      if (response.headers['set-cookie']) cookie = response.headers['set-cookie'].split(';')[0];
      csrf = response.body.match(/name="csrf" value="([^"]+)"/)?.[1] ?? csrf;
      return response;
    };
  }
  return { client, restart, path };
}

test('course discovery, server-rendered lessons, sources, image routes and search index', async (t) => {
  const { client } = fixture(t);
  const visit = client();
  assert.equal((await visit('/')).headers.location, catalog.size === 1 ? overview : '/courses');
  for (const path of [
    '/courses',
    '/exams',
    overview,
    overview + '/resources',
    overview + '/exams',
  ]) {
    const res = await visit(path);
    assert.equal(res.status, 200);
    assert.ok(res.body.includes('rel="canonical"'));
    assert.ok(
      res.body.includes('content="' + origin + path + '"') ||
        res.body.includes('href="' + origin + path + '"'),
    );
  }
  const map = (await visit('/sitemap.xml')).body;
  assert.ok(map.includes(origin + lesson));
  assert.ok(!map.includes('/attempts'));
  assert.ok((await visit('/robots.txt')).body.includes(origin + '/sitemap.xml'));
  const directory = await visit('/llms.txt');
  assert.equal(directory.status, 200);
  assert.equal(directory.headers['set-cookie'], undefined);
  for (const c of catalog.values()) assert.ok(directory.body.includes(origin + coursePath(c) + '/resources'));
  const allSchemas = (html) => [...html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/gs)].map(match => JSON.parse(match[1]));
  const site = allSchemas((await visit('/courses')).body).find(item => item['@type'] === 'WebSite');
  assert.equal(site.url, origin + '/');
  const trail = allSchemas((await visit(lesson)).body).find(item => item['@type'] === 'BreadcrumbList');
  assert.deepEqual(trail.itemListElement.map(item => item.item), [origin + '/courses', origin + overview, origin + lesson]);
  const structured = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]);
  for (const path of ['/courses', '/exams']) {
    const visible = [...catalog.values()].filter(c => path === '/courses' || c.exams.length);
    const directoryHtml = (await visit(path)).body;
    const schema = structured(directoryHtml);
    const list = path === '/courses' ? schema : schema.mainEntity;
    assert.equal(list['@type'], 'ItemList');
    assert.equal(list.numberOfItems, visible.length);
    assert.deepEqual(list.itemListElement.map(entry => entry.url ?? entry.item.url),
      visible.map(c => path === '/exams' ? origin + coursePath(c) + '/exams' : origin + '/courses#' + c.id));
    if (path === '/courses') {
      for (const { item, url } of list.itemListElement) {
        const detail = structured((await visit(new URL(item['@id']).pathname)).body);
        assert.equal(item['@type'], 'Course');
        assert.equal(url, undefined, 'Course carousel entries must use only the nested item URL');
        assert.ok(directoryHtml.includes('id="' + new URL(item.url).hash.slice(1) + '"'));
        for (const field of ['@id', 'name', 'description', 'provider']) assert.deepEqual(item[field], detail[field]);
        assert.ok(detail.syllabusSections.every(section => section['@type'] === 'Syllabus'));
        assert.equal(detail.hasPart, undefined);
      }
    }
  }
  const filteredList = structured((await visit('/courses?provider=AWS')).body);
  assert.deepEqual(filteredList.itemListElement.map(entry => entry.item.name),
    [...catalog.values()].filter(c => c.provider === 'AWS').map(c => c.title));
  for (const c of catalog.values()) {
    for (const m of c.modules) {
      const page = await visit(modulePath(c, m));
      assert.equal(page.status, 200);
      assert.ok(page.body.includes('LearningResource'));
      assert.ok(structured(page.body).citation.includes(c.sources[0].url));
      for (const [, ref] of m.body.matchAll(/<a href="(https?:[^"]+)"/g))
        assert.ok(structured(page.body).citation.includes(ref.replaceAll('&amp;', '&')));
      const related = [...m.body.matchAll(/<a href="\/courses\/([^/]+)\/modules\/([\w-]+)"/g)]
        .filter(([, id]) => id !== c.id);
      assert.ok(related.length, 'Missing cross-course lesson link on ' + m.id);
      for (const [, id, target] of related)
        assert.ok(catalog.get(id)?.modules.some(module => module.id === target), 'Missing lesson ' + target);
      assert.ok(page.body.includes(m.body));
      assert.ok(!page.body.includes(m.questions[0].e));
      for (const [, src] of m.body.matchAll(/<img[^>]+src="([^"]+)"/g))
        assert.equal((await visit(src)).status, 200);
    }
  }
  for (const path of [
    '/assets/app.css',
    '/assets/mark.svg',
    '/assets/ribbon.svg',
    '/assets/study.js',
  ])
    assert.equal((await visit(path)).status, 200);
  assert.equal((await visit('/courses/missing')).status, 404);
});

test('a guest completes lessons and quizzes, creates an account, and resumes from another session after restart', async (t) => {
  const f = fixture(t);
  const guest = f.client();
  const initial = await guest(lesson);
  assert.match(initial.headers['set-cookie'], /__Host-strata=.*HttpOnly.*Secure/);
  assert.equal((await guest(lesson + '/complete', {})).status, 303);
  assert.equal((await guest(lesson + '/complete', {})).status, 303);
  const start = startPath(course, 'quiz', mod);
  const attempt = (await guest(start, {})).headers.location;
  assert.equal((await guest(start, {})).headers.location, attempt);
  for (const [i, q] of mod.questions.entries()) {
    const screen = await guest(attempt);
    assert.ok(screen.body.includes('name="answer"'));
    assert.ok(!screen.body.includes(q.e));
    assert.equal((await guest(attempt, { index: i, answer: 0, go: 'check' })).status, 303);
    assert.match((await guest(attempt)).body, /class="feedback"/);
    assert.equal((await guest(attempt, { index: i, answer: 1, go: 'check' })).status, 409);
    assert.equal(
      (await guest(attempt, { index: i, go: i === mod.questions.length - 1 ? 'submit' : i + 1 }))
        .status,
      303,
    );
  }
  assert.match((await guest(attempt)).body, /Answer review/);
  const credentials = {
    email: 'Student@Example.com',
    password: 'a test passphrase for learning',
    next: '/progress',
  };
  const registered = await guest('/account/register', credentials);
  assert.equal(registered.status, 303);
  assert.match((await guest('/progress')).body, /1 of 21 modules completed/);
  await guest(lesson);
  const newAttempt = (await guest(start, {})).headers.location;
  assert.notEqual(newAttempt, attempt);
  f.restart();
  assert.match((await guest('/account')).body, /student@example.com/);
  assert.equal((await guest('/account/logout', {})).status, 303);
  assert.equal((await guest(attempt)).status, 404);
  const second = f.client();
  await second(modulePath(course, course.modules[1]));
  await second(modulePath(course, course.modules[1]) + '/complete', {});
  const bad = await second('/account/login', { ...credentials, password: 'incorrect' });
  assert.equal(bad.status, 401);
  assert.equal((await second('/account/login', credentials)).status, 303);
  const progress = await second('/progress');
  assert.match(progress.body, /2 of 21 modules completed/);
  assert.ok(progress.body.includes(newAttempt));
  assert.ok(progress.body.includes(attempt));
  assert.equal((await second(attempt)).status, 200);
});

test('mocks save answers, resume, confirm submission and grade by domain', async (t) => {
  const f = fixture(t);
  const visit = f.client();
  const exam = course.exams[0];
  await visit(overview + '/exams');
  const id = (await visit(startPath(course, 'exam', exam), {})).headers.location;
  let page = await visit(id);
  assert.match(page.body, /data-remaining=/);
  assert.ok(!page.body.includes(exam.questions[0].e));
  assert.equal((await visit(id, { index: 0, answer: 1, go: 'save' })).status, 204);
  assert.match((await visit(id)).body, /value="1" checked/);
  assert.equal((await visit(id, { index: 0, answer: 2, go: '1' })).status, 303);
  page = await visit(id);
  assert.match(page.body, /Question 02 \/ 45/);
  const confirm = await visit(id, { index: 1, go: 'confirm' });
  assert.equal(confirm.headers.location, id + '?confirm=1');
  assert.match((await visit(confirm.headers.location)).body, /answered 1 of 45/);
  assert.equal((await visit(id, { index: 1, go: 'submit' })).status, 303);
  page = await visit(id);
  assert.match(page.body, /44 unanswered/);
  assert.match(page.body, /Results by objective/);
  for (const name of Object.values(course.domains)) assert.ok(page.body.includes(name));
  assert.equal((page.body.match(/class="review"/g) ?? []).length, 45);
  assert.equal((await visit(id, { index: 0, answer: 3, go: 'save' })).status, 409);
});

test('the server enforces deadlines and preserves the saved answers when the browser is closed', async (t) => {
  const f = fixture(t);
  const visit = f.client();
  await visit(overview + '/exams');
  const url = (await visit(startPath(course, 'exam', course.exams[1]), {})).headers.location;
  await visit(url, { index: 0, answer: 2, go: 'save' });
  const db = new DatabaseSync(f.path);
  db.prepare('UPDATE attempts SET deadline=? WHERE id=?').run(Date.now() - 1, url.split('/').pop());
  db.close();
  assert.match((await visit('/progress')).body, /Assessment history/);
  assert.equal((await visit(url, { index: 1, answer: 1, go: 'save' })).status, 409);
  assert.match((await visit(url)).body, /44 unanswered/);
});

test('private attempts and changes are scoped to the learner and the submitted form', async (t) => {
  const f = fixture(t);
  const a = f.client(),
    b = f.client();
  await a(lesson);
  await b(lesson);
  const id = (await a(startPath(course, 'quiz', mod), {})).headers.location;
  assert.equal((await b(id)).status, 404);
  assert.equal((await b(id, { index: 0, answer: 0, go: 'check' })).status, 404);
  assert.equal((await a(lesson + '/complete', { csrf: 'incorrect' })).status, 403);
  assert.equal(
    (await a(lesson + '/complete', {}, { origin: 'https://other.example' })).status,
    403,
  );
  assert.equal((await a(startPath(course, 'quiz', mod))).status, 404);
  assert.equal((await a(id, { index: 0, answer: 8, go: 'check' })).status, 400);
});

test('both full-length mocks cover every objective and are disjoint from quizzes and each other', () => {
  const pilot = catalog.get('databricks-data-engineer-associate');
  assert.equal(pilot.modules.length, 21);
  assert.equal(pilot.exams.length, 2);
  for (const e of pilot.exams) {
    assert.equal(e.minutes, 90);
    assert.equal(e.questions.length, 45);
    assert.deepEqual(
      new Set(e.questions.map((q) => q.domain)),
      new Set(Object.keys(pilot.domains)),
    );
  }
  const all = [...pilot.modules, ...pilot.exams].flatMap((activity) => activity.questions);
  assert.equal(new Set(all.map((q) => q.q.trim().toLowerCase())).size, all.length);
});

test('a new course package automatically supplies library, lesson, quiz, mock and sitemap routes', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'strata-course-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const id = 'sample-certification';
  const folder = join(directory, id);
  for (const sub of ['modules', 'exams']) mkdirSync(join(folder, sub), { recursive: true });
  const entry = {
    id: 'first',
    title: 'First lesson',
    description: 'Practice the first objective.',
    group: 'Foundations',
    domain: 'basics',
  };
  const manifest = {
    ...course,
    id,
    title: 'Sample certification',
    shortTitle: 'Sample',
    transcriptReview: undefined,
    domains: { basics: 'Basics' },
    modules: [entry],
    exams: [{ id: 'trial', title: 'Trial exam', description: 'Check your knowledge.', minutes: 5 }],
  };
  writeFileSync(join(folder, 'course.json'), JSON.stringify(manifest));
  writeFileSync(
    join(folder, 'modules/first.html'),
    '<h2>Foundations</h2><p>Learning material.</p>',
  );
  const q = { q: 'First question?', o: ['One', 'Two'], a: 0, e: 'One is first.' };
  writeFileSync(join(folder, 'modules/first.json'), JSON.stringify([q]));
  writeFileSync(
    join(folder, 'exams/trial.json'),
    JSON.stringify([{ ...q, q: 'Exam question?', domain: 'basics' }]),
  );
  const extra = loadCatalog(directory);
  const courses = new Map([...catalog, ...extra]);
  const request = fixture(t, courses).client();
  assert.equal((await request('/')).headers.location, '/courses');
  assert.equal((await request('/guides/' + id + '/study-plan')).status, 404);
  const page = await request('/courses/' + id);
  assert.match(page.body, /Sample certification study guide/);
  assert.ok((await request('/sitemap.xml')).body.includes('/courses/' + id + '/modules/first'));
  await request('/courses/' + id + '/modules/first');
  assert.equal((await request('/courses/' + id + '/quiz/first/start', {})).status, 303);
  assert.equal((await request('/courses/' + id + '/exam/trial/start', {})).status, 303);
});

test('a new learner registers, completes a module and quiz, and finishes all 45 mock questions in dark theme', async (t) => {
  const request = fixture(t).client('dark');
  const signup = await request('/account/register');
  assert.match(signup.body, /<html lang="en" data-theme="dark">/);
  assert.equal(
    (
      await request('/account/register', {
        email: 'study-walkthrough@example.test',
        password: 'disposable study account',
        next: lesson,
      })
    ).headers.location,
    lesson,
  );
  const reader = await request(lesson);
  assert.match(reader.body, /aria-controls="course-outline" aria-expanded="false"/);
  await request(lesson + '/complete', {});
  assert.match((await request(lesson)).body, /Module completed/);
  const quiz = (await request(startPath(course, 'quiz', mod), {})).headers.location;
  for (const [index] of mod.questions.entries()) {
    const checked = await request(quiz, { index, answer: 0, go: 'check' });
    assert.equal(checked.headers.location, quiz);
    assert.match((await request(quiz)).body, /id="feedback"/);
    const next = await request(quiz, {
      index,
      go: index + 1 === mod.questions.length ? 'submit' : index + 1,
    });
    assert.equal(next.headers.location, quiz);
  }
  assert.match((await request(quiz)).body, /Answer review/);
  const exam = course.exams[0];
  await request(overview + '/exams');
  const url = (await request(startPath(course, 'exam', exam), {})).headers.location;
  for (const [index, question] of exam.questions.entries()) {
    const screen = await request(url);
    const options = [
      ...screen.body.matchAll(
        /name="answer" value="(\d+)"[^>]*><span class="letter">[^<]+<\/span><span>(.*?)<\/span>/gs,
      ),
    ];
    const actualText = (value) =>
      value
        .replace(/<\/?code>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&')
        .replaceAll('`', '');
    const correct = options.find(
      ([, , text]) => actualText(text) === actualText(question.o[question.a]),
    );
    assert.ok(correct, question.q);
    await request(url, {
      index,
      answer: correct[1],
      go: index < exam.questions.length - 1 ? index + 1 : 'confirm',
    });
  }
  await request(url, { index: 44, go: 'submit' });
  assert.match((await request(url)).body, /45 of 45 correct/);
  const progress = (await request('/progress')).body;
  assert.match(progress, /100%/);
  assert.match(progress, /1 of 21 modules completed/);
  assert.ok(progress.includes(quiz) && progress.includes(url));
  assert.match(progress, /<option value="dark" selected>/);
});

test('appearance is rendered before first paint on every shared layout', async (t) => {
  const { client } = fixture(t);
  for (const value of ['system', 'light', 'dark', 'unexpected']) {
    const theme = value === 'unexpected' ? 'system' : value;
    const visit = client(value);
    for (const path of [overview, lesson, '/account/register', '/exams', '/progress', '/missing']) {
      const { body } = await visit(path);
      assert.ok(body.includes(`<html lang="en" data-theme="${theme}">`));
      assert.ok(body.includes(`<option value="${theme}" selected>`));
    }
  }
});

function questionNumbers(bank, task) {
  return bank.flatMap((q, i) => q.task === task ? [i + 1] : []).join(', ');
}

test('the November 2026 CCAR-F blueprint is taught and assessed in both independent papers', () => {
  const architect = catalog.get('anthropic-claude-certified-architect-foundations');
  const [guide, ...lessons] = architect.modules;
  const domainIds = Object.keys(architect.domains);
  const expected = [7, 5, 6, 6, 6].flatMap((count, i) =>
    Array.from({ length: count }, (_, j) => (i + 1) + '.' + (j + 1)));
  const lessonByTask = new Map();
  for (const lesson of lessons) {
    assert.deepEqual(new Set(lesson.questions.map(q => q.task)), new Set(lesson.objectives));
    for (const task of lesson.objectives) {
      assert.ok(!lessonByTask.has(task));
      lessonByTask.set(task, lesson);
      assert.equal(lesson.domain, domainIds[Number(task[0]) - 1]);
      const anchor = 'task-' + task.replace('.', '-');
      assert.ok(lesson.body.includes('id="' + anchor + '"'));
      const section = lesson.body.split('id="' + anchor + '"')[1].split('<h3')[0];
      assert.match(section, /<section class="worked-case">[\s\S]+?<details><summary>[^<]+<\/summary><p>/, task);
      assert.ok(lesson.questions.filter(q => q.task === task).length >= 3, 'Quiz practice for ' + task);
      const row = guide.body.split('\n').find(line => line.startsWith('<tr><th scope="row"><a href="./' + lesson.id + '#' + anchor + '"'));
      const quizLink = '<a href="./' + lesson.id + '#practice">' + questionNumbers(lesson.questions, task) + '</a>';
      const mockCells = architect.exams.map(exam => '<td>' + questionNumbers(exam.questions, task) + '</td>').join('');
      assert.ok(row?.includes(quizLink + '</td>' + mockCells), 'Published question numbers for ' + task);
    }
  }
  assert.deepEqual(new Set(lessonByTask.keys()), new Set(expected));
  assert.equal(architect.exams.length, 2);
  for (const exam of architect.exams) {
    assert.equal(exam.minutes, 120);
    assert.equal(exam.questions.length, 60);
    assert.ok(exam.questions.every(q => !q.unscored));
    assert.deepEqual(new Set(exam.questions.map(q => q.task)), new Set(expected));
    assert.deepEqual(domainIds.map(id => exam.questions.filter(q => q.domain === id).length),
      [16, 11, 12, 12, 9]);
    assert.equal(new Set(exam.questions.map(q => q.scenario)).size, 4);
    assert.ok(exam.questions.some(q => Array.isArray(q.a)));
    for (const question of exam.questions) {
      assert.equal(question.domain, lessonByTask.get(question.task).domain);
    }
  }
});

test('courses can be found by combined facets and topic with native GET requests', async t => {
  const visit = fixture(t).client();
  const id = 'anthropic-claude-certified-architect-foundations';
  const all = await visit('/courses');
  for (const course of catalog.values()) assert.ok(all.body.includes(coursePath(course)));
  const filtered = await visit('/courses?provider=Anthropic&type=Certification+prep&level=Foundations&q=mcp');
  assert.ok(filtered.body.includes('/courses/' + id));
  assert.ok(!filtered.body.includes(coursePath(course)));
  assert.match(filtered.body, /value="Anthropic" selected/);
  assert.match((await visit('/courses?type=Skills+course')).body, /href="\/courses\/sql-querying-with-sqlite"/);
  const empty = await visit('/courses?provider=Anthropic&type=Skills+course');
  assert.match(empty.body, /No courses match/);
  assert.match(empty.body, /href="\/courses">Clear filters/);
  const injected = await visit('/courses?provider=%3Cscript%3Ex%3C%2Fscript%3E');
  assert.ok(!injected.body.includes('<script>x</script>'));
  assert.match((await visit('/exams?provider=Anthropic')).body, /Service and delivery/);
  assert.ok(!(await visit('/exams')).body.includes('sql-querying-with-sqlite'));
});

test('all displayed SQLite queries run against the workshop dataset', () => {
  const sql = catalog.get('sql-querying-with-sqlite');
  const blocks = sql.modules.flatMap(lesson => [...lesson.body.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g)].map(m => m[1]));
  const [setup, ...queries] = blocks;
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(setup);
    const results = queries.map(query => db.prepare(query.replaceAll('&lt;', '<').replaceAll('&gt;', '>')).all().map(row => Object.values(row)));
    assert.deepEqual(results, [
      [[12, '2026-04-02', null], [11, '2026-04-01', 3]],
      [[13, '2026-04-02', 5]],
      [['North', 11], ['North', 12], ['South', null], ['West', null]],
      [['South'], ['West']],
      [['North', 2, 1, 3], ['South', 0, 0, null], ['West', 0, 0, null]],
      [['North', 1]],
      [[1, 13, '2026-04-02'], [2, 14, '2026-04-03']],
      [[1, 11, 3], [1, 12, 3], [1, 13, 8], [2, 14, 2]],
    ]);
  } finally { db.close(); }
});

test('December 7 CCAR-P study map covers all 39 skills in lessons, quizzes and the scored portion of each paper', () => {
  const professional = catalog.get('anthropic-claude-certified-architect-professional');
  const [guide, ...lessons] = professional.modules;
  const domains = Object.keys(professional.domains);
  const expected = [6, 6, 8, 7, 6, 3, 3].flatMap((size, i) =>
    Array.from({ length: size }, (_, j) => (i + 1) + '.' + (j + 1)));
  assert.deepEqual(lessons.flatMap(lesson => lesson.objectives), expected);
  assert.equal(professional.exams.length, 2);
  for (const [i, exam] of professional.exams.entries()) {
    assert.equal(exam.minutes, 120);
    assert.equal(exam.questions.length, 70);
    const scored = exam.questions.filter(q => !q.unscored);
    assert.equal(scored.length, 60);
    assert.deepEqual(new Set(scored.map(q => q.task)), new Set(expected));
    const counts = domains.map(domain => scored.filter(q => q.domain === domain).length);
    assert.deepEqual(counts, i === 0 ? [11, 8, 13, 10, 9, 4, 5] : [11, 8, 12, 10, 10, 4, 5]);
    assert.ok(scored.some(q => Array.isArray(q.a)));
    for (const q of exam.questions) {
      assert.ok(expected.includes(q.task));
      assert.equal(q.domain, domains[Number(q.task[0]) - 1]);
    }
  }
  for (const lesson of lessons) {
    assert.deepEqual(new Set(lesson.questions.map(q => q.task)), new Set(lesson.objectives));
    for (const task of lesson.objectives) {
      const anchor = 'task-' + task.replace('.', '-');
      assert.equal(lesson.domain, domains[Number(task[0]) - 1]);
      assert.ok(lesson.body.includes('id="' + anchor + '"'));
      const section = lesson.body.split('id="' + anchor + '"')[1].split('<h3')[0];
      assert.match(section, /<section class="worked-case">[\s\S]+?<details><summary>[^<]+<\/summary><p>/, task);
      assert.ok(lesson.questions.filter(q => q.task === task).length >= 3, 'Quiz practice for ' + task);
      const row = guide.body.split('\n').find(line => line.includes('./' + lesson.id + '#' + anchor + '"'));
      assert.ok(row?.includes('>' + task + ' · '), task);
      const quizItems = questionNumbers(lesson.questions, task);
      const mockCells = professional.exams.map(e => '<td>' + questionNumbers(e.questions, task) + '</td>').join('');
      assert.ok(row.includes(quizItems + '</a></td>' + mockCells), 'Published question numbers for ' + task);
    }
  }
});

test('expired Professional attempts retain the 60-item grading denominator across restart', async t => {
  const f = fixture(t);
  const visit = f.client();
  const professional = catalog.get('anthropic-claude-certified-architect-professional');
  await visit(coursePath(professional) + '/exams');
  const attempts = [];
  for (const [i, exam] of professional.exams.entries()) {
    const url = (await visit(startPath(professional, 'exam', exam), {})).headers.location;
    const id = url.split('/').pop();
    // Simulate the two boundary cases on the saved, shuffled question snapshot.
    const db = new DatabaseSync(f.path);
    try {
      const { questions } = db.prepare('SELECT questions FROM attempts WHERE id=?').get(id);
      const answers = JSON.parse(questions).map(q => Boolean(q.unscored) === Boolean(i) ? q.a : null);
      db.prepare('UPDATE attempts SET answers=?, deadline=? WHERE id=?')
        .run(JSON.stringify(answers), Date.now() - 1, id);
    } finally { db.close(); }
    attempts.push(url);
  }
  f.restart();
  const progress = await visit('/progress');
  for (const [i, url] of attempts.entries()) {
    const results = await visit(url);
    assert.ok(results.body.includes((i ? 0 : 60) + ' of 60 correct'));
    assert.ok(results.body.includes('10 unscored items'));
    assert.ok(progress.body.includes('<b>' + (i ? 0 : 100) + '%</b>'));
  }
});

test('SAA-C03 maps each objective to teaching, quiz practice and scored questions on both blueprint-weighted papers', () => {
  const aws = catalog.get('aws-certified-solutions-architect-associate');
  const [guide, ...lessons] = aws.modules;
  const domains = Object.keys(aws.domains);
  const tasks = [3, 2, 5, 4].flatMap((size, domain) =>
    Array.from({ length: size }, (_, i) => (domain + 1) + '.' + (i + 1)));
  assert.deepEqual(lessons.flatMap(lesson => lesson.objectives), tasks);
  assert.equal(aws.exams.length, 2);
  for (const exam of aws.exams) {
    assert.equal(exam.minutes, 130);
    assert.equal(exam.questions.length, 65);
    const scored = exam.questions.filter(q => !q.unscored);
    assert.deepEqual(domains.map(domain => scored.filter(q => q.domain === domain).length), [15, 13, 12, 10]);
    assert.deepEqual(new Set(scored.map(q => q.task)), new Set(tasks));
    assert.ok(scored.some(q => Array.isArray(q.a)));
    for (const q of exam.questions) {
      assert.ok(tasks.includes(q.task));
      assert.equal(q.domain, domains[Number(q.task[0]) - 1]);
      assert.ok(Array.isArray(q.a) ? q.o.length >= 5 : q.o.length === 4);
    }
  }
  for (const lesson of lessons) {
    const [task] = lesson.objectives;
    const anchor = 'task-' + task.replace('.', '-');
    assert.equal(lesson.domain, domains[Number(task[0]) - 1]);
    assert.ok(lesson.body.includes('id="' + anchor + '"'));
    assert.match(lesson.body, /class="worked-case">[\s\S]*?<details><summary>[^<]+<\/summary><p>/);
    assert.ok(lesson.questions.length >= 5 && lesson.questions.every(q => q.task === task));
    const row = guide.body.split('\n').find(line => line.startsWith('<tr><th scope="row"><a href="./' + lesson.id + '#' + anchor + '"'));
    const quiz = '<a href="./' + lesson.id + '#practice">' + questionNumbers(lesson.questions, task) + '</a>';
    const mockCells = aws.exams.map(exam => {
      const numbers = exam.questions.flatMap((q, i) => q.task === task && !q.unscored ? [i + 1] : []);
      return '<td>' + numbers.join(', ') + '</td>';
    });
    assert.ok(row?.includes(quiz + '</td>' + mockCells.join('')), 'Published SAA-C03 references for ' + task);
  }
});

test('SAP-C03 teaches and assesses every numbered skill and publishes the scored references for each form', () => {
  const professional = catalog.get('aws-certified-solutions-architect-professional');
  const [guide, ...lessons] = professional.modules;
  const domainIds = Object.keys(professional.domains);
  const skillCounts = [[13, 4, 5, 5, 7], [5, 4, 6, 6, 3], [4, 5, 5, 5], [6, 6, 5], [4, 5, 7, 5]];
  const skillsByTask = new Map();
  for (const [d, tasks] of skillCounts.entries()) {
    for (const [t, size] of tasks.entries()) {
      const task = (d + 1) + '.' + (t + 1);
      skillsByTask.set(task, Array.from({ length: size }, (_, s) => task + '.' + (s + 1)));
    }
  }
  const allSkills = new Set(Array.from(skillsByTask.values()).flat());
  assert.deepEqual(lessons.flatMap(lesson => lesson.objectives), [...skillsByTask.keys()]);
  assert.equal(professional.exams.length, 2);
  for (const exam of professional.exams) {
    const scored = exam.questions.filter(q => !q.unscored);
    assert.equal(exam.minutes, 180);
    assert.equal(exam.questions.length, 75);
    assert.equal(scored.length, 65);
    assert.deepEqual(new Set(scored.flatMap(q => q.skills)), allSkills);
    assert.deepEqual(domainIds.map(d => scored.filter(q => q.domain === d).length), [16, 16, 10, 10, 13]);
    assert.ok(scored.some(q => Array.isArray(q.a)));
    for (const q of exam.questions) {
      assert.ok(q.skills.length && q.skills.every(id => skillsByTask.get(q.task)?.includes(id)));
      assert.equal(q.domain, domainIds[Number(q.task[0]) - 1]);
      assert.ok(Array.isArray(q.a) ? q.o.length >= 5 : q.o.length === 4);
    }
  }

  const rows = new Map([...guide.body.matchAll(/<tr data-(?:skill|task)="([\d.]+)">(.+?)<\/tr>/g)]
    .map(([, id, contents]) => [id, contents]));
  assert.equal(rows.size, skillsByTask.size + allSkills.size);
  for (const lesson of lessons) {
    const [task] = lesson.objectives;
    const skills = skillsByTask.get(task);
    assert.deepEqual(lesson.skills, skills);
    assert.equal(lesson.domain, domainIds[Number(task[0]) - 1]);
    assert.ok(lesson.questions.length >= 5 && lesson.questions.every(q => q.task === task));
    assert.deepEqual(new Set(lesson.questions.flatMap(q => q.skills)), new Set(skills));
    assert.match(lesson.body, /class="worked-case">[\s\S]*?<summary>[^<]+<\/summary><p>/);
    for (const id of [task, ...skills]) {
      const anchor = (id === task ? 'task-' : 'skill-') + id.replaceAll('.', '-');
      assert.ok(lesson.body.includes('id="' + anchor + '"'));
      const row = rows.get(id);
      assert.ok(row.includes('href="./' + lesson.id + '#' + anchor + '"'), id);
      function referenceNumbers(questions) {
        const refs = questions.flatMap((q, index) =>
          !q.unscored && (q.task === id || q.skills.includes(id)) ? [index + 1] : []);
        assert.ok(refs.length, 'Missing assessment coverage for ' + id);
        return refs.join(', ');
      }
      const quizLink = '<a href="./' + lesson.id + '#practice">' + referenceNumbers(lesson.questions) + '</a>';
      const mockCells = professional.exams.map(e => '<td>' + referenceNumbers(e.questions) + '</td>').join('');
      assert.ok(row.includes(quizLink + '</td>' + mockCells), 'Incorrect published references for ' + id);
    }
  }
});

test('public preparation guides resolve from the catalog, with crawlable links and consistent metadata', async t => {
  const request = fixture(t).client();
  const sitemap = (await request('/sitemap.xml')).body;
  const llms = (await request('/llms.txt')).body;
  const directory = await request('/guides');
  const schemas = html => [...html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/gs)].map(m => JSON.parse(m[1]));
  const list = schemas(directory.body).find(schema => schema['@type'] === 'CollectionPage').mainEntity;
  assert.equal(directory.status, 200);
  assert.equal(directory.headers['set-cookie'], undefined);
  assert.ok((await request('/courses')).body.includes('href="/guides"'));
  assert.ok(sitemap.includes('<loc>' + origin + '/guides</loc>'));
  const published = new Set(list.itemListElement.map(item => item.url));
  assert.equal(list.numberOfItems, published.size);
  for (const comparison of comparisons) {
    const available = comparison.paths.every(path => catalog.get(path.course)?.preparation);
    assert.equal(published.has(origin + '/guides/compare/' + comparison.slug), Boolean(available), comparison.slug);
  }
  const links = html => [...new Set([...html.matchAll(/href="(\/[^"#?]+)(?:#[^"]*)?"/g)].map(m => m[1]))];
  const targets = new Set();
  for (const url of published) {
    const path = new URL(url).pathname;
    assert.ok(directory.body.includes('href="' + path + '"'));
    assert.ok(sitemap.includes('<loc>' + url + '</loc>'));
    assert.ok(llms.includes('(' + url + ')'));
    const res = await request(path);
    assert.equal(res.status, 200, path);
    assert.ok(res.body.includes('rel="canonical" href="' + url + '"'));
    assert.doesNotMatch(res.body, /name="robots" content="noindex/);
    const article = schemas(res.body).find(schema => schema['@type'] === 'Article');
    assert.equal(article.mainEntityOfPage, url);
    assert.ok(article.citation.length && article.citation.every(source => res.body.includes(source)));
    const trail = schemas(res.body).find(schema => schema['@type'] === 'BreadcrumbList');
    assert.equal(trail.itemListElement.at(-1).item, url);
    assert.ok(!res.body.includes('undefined'));
    for (const href of links(res.body)) if (/^\/(courses|guides)(\/|$)/.test(href)) targets.add(href);
  }
  for (const path of targets) assert.equal((await request(path)).status, 200, path);
  for (const item of catalog.values()) {
    const base = '/guides/' + item.id;
    if (item.type === 'Certification prep') {
      const brief = item.preparation.examBrief;
      assert.ok(brief, item.id);
      const path = base + '/' + brief.slug;
      assert.ok(published.has(origin + path), item.id);
      assert.ok((await request(coursePath(item))).body.includes('href="' + path + '"'));
      const page = await request(path);
      const article = schemas(page.body).find(schema => schema['@type'] === 'Article');
      assert.equal(article.headline, brief.title);
      assert.ok(brief.facts.every(fact => article.citation.includes(fact.url)));
      assert.ok(page.body.includes('<summary>Show the worked answer</summary>'));
      for (const step of brief.steps) assert.ok(page.body.includes('href="' + coursePath(item) + '/modules/' + step.module + '"'));
    }
    for (const suffix of ['/study-plan', '/practice-questions']) {
      const expected = Boolean(item.preparation);
      assert.equal(published.has(origin + base + suffix), expected, item.id);
      if (expected) assert.ok((await request(coursePath(item))).body.includes('href="' + base + suffix + '"'));
    }
  }
  const redirect = await request('/guides/compare/az-900-vs-dp-900/');
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.location, '/guides/compare/az-900-vs-dp-900');
  for (const path of ['/guides/compare/missing', '/guides/sql-querying-with-sqlite/study-plan', '/guides/aws-certified-cloud-practitioner/unknown']) {
    assert.equal((await request(path)).status, 404, path);
  }
});
