import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../app/catalog.js';

const catalog = loadCatalog();

for (const [id, domainCounts] of [
  ['github-advanced-security', [9, 9, 9, 7, 9, 7]],
  ['github-copilot', [8, 14, 7, 7, 7, 7]],
  ['github-administration', [9, 7, 15, 12, 7]],
]) {
  test(id + ' maps both timed papers to the published topic lessons', () => {
    const course = catalog.get(id);
    const [map, ...lessons] = course.modules;
    assert.equal(course.exams.length, 2);
    for (const paper of course.exams) {
      assert.equal(paper.minutes, 100);
      assert.equal(paper.questions.length, 50);
      const counts = Object.keys(course.domains).map(domain =>
        paper.questions.filter(q => q.domain === domain && !q.unscored).length);
      assert.deepEqual(counts, domainCounts);
    }
    for (const lesson of lessons) {
      const [task] = lesson.objectives;
      const anchor = 'task-' + task.replace('.', '-');
      assert.ok(lesson.body.includes('id="' + anchor + '"'));
      const cells = course.exams.map(paper => {
        const items = paper.questions.flatMap((q, index) => q.task === task ? [index + 1] : []);
        assert.ok(items.length);
        return '<td>' + items.join(', ') + '</td>';
      });
      const row = map.body.split('<tr>').find(s => s.includes('href="./' + lesson.id + '#' + anchor + '"'));
      assert.ok(row?.includes(cells.join('')), 'Wrong paper references for ' + lesson.id);
    }
  });
}

const blueprints = [
  { id: 'github-foundations', skills: [[3, 4], [5], [4], [5], [4], [5], [6]],
    counts: [17, 8, 7, 8, 5, 9, 6], chapters: 26, duration: '9:54:07' },
  { id: 'github-actions', skills: [[3, 9, 4], [4, 2, 5], [2, 2, 3], [3, 4, 2], [8, 2]],
    counts: [16, 13, 12, 17, 10], chapters: 7, duration: '3:09:58' },
];

function itemNumbers(questions, id) {
  const numbers = questions.flatMap((q, i) => q.task === id || q.skills.includes(id) ? [i + 1] : []);
  assert.ok(numbers.length, 'Missing assessed objective ' + id);
  return numbers.join(', ');
}

for (const spec of blueprints) {
  test(spec.id + ' maps the published skills to the quiz and each independent paper', () => {
    const course = catalog.get(spec.id);
    const [map, ...lessons] = course.modules;
    const domains = Object.keys(course.domains);
    const tasks = spec.skills.flatMap((size, d) => size.map((count, g) => ({
      id: [d + 1, g + 1].join('.'), domain: domains[d], count,
    })));
    assert.equal(lessons.length, tasks.length);
    assert.equal(course.exams.length, 2);
    for (const paper of course.exams) {
      assert.equal(paper.minutes, 100);
      assert.deepEqual(domains.map(id => paper.questions.filter(q => q.domain === id && !q.unscored).length), spec.counts);
      assert.ok(paper.questions.some(q => Array.isArray(q.a)));
    }
    const rows = new Map([...map.body.matchAll(/<tr data-(?:skill|task)="([\d.]+)">(.+?)<\/tr>/g)]
      .map(([, id, row]) => [id, row]));
    assert.equal(rows.size, tasks.reduce((count, task) => count + task.count + 1, 0));
    for (const [i, task] of tasks.entries()) {
      const lesson = lessons[i];
      const skills = Array.from({ length: task.count }, (_, n) => task.id + '.' + (n + 1));
      assert.deepEqual(lesson.objectives, [task.id]);
      assert.deepEqual(lesson.skills, skills);
      assert.equal(lesson.domain, task.domain);
      assert.ok(lesson.questions.length >= 5);
      assert.equal((lesson.body.match(/class="worked-case"/g) ?? []).length, 2);
      const questions = [...lesson.questions, ...course.exams.flatMap(paper => paper.questions.filter(q => q.task === task.id))];
      for (const q of questions) {
        assert.equal(q.task, task.id);
        assert.equal(q.domain, task.domain);
        assert.ok(q.skills.length && q.skills.every(skill => skills.includes(skill)));
      }
      for (const id of [task.id, ...skills]) {
        const anchor = (id === task.id ? 'task-' : 'skill-') + id.replaceAll('.', '-');
        assert.ok(lesson.body.includes('id="' + anchor + '"'));
        const row = rows.get(id);
        assert.ok(row.includes('href="./' + lesson.id + '#' + anchor + '"'));
        const quiz = '<a href="./' + lesson.id + '#practice">' + itemNumbers(lesson.questions, id) + '</a>';
        const papers = course.exams.map(paper => '<td>' + itemNumbers(paper.questions, id) + '</td>');
        assert.ok(row.includes(quiz + '</td>' + papers.join('')), 'Wrong question references for ' + id);
      }
    }
    const chapters = [...map.body.matchAll(/watch\?v=[\w-]+&amp;t=(\d+)s">[^<]+<\/a><br>([\d:]+)–([\d:]+)/g)];
    assert.equal(chapters.length, spec.chapters);
    let cursor = '0:00:00';
    for (const [, sec, start, end] of chapters) {
      assert.equal(start, cursor);
      assert.equal(Number(sec), start.split(':').reduce((value, part) => value * 60 + Number(part), 0));
      cursor = end;
    }
    assert.equal(cursor, spec.duration);
  });
}
