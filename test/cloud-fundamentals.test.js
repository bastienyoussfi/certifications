import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../app/catalog.js';

const catalog = loadCatalog();
const courses = [
  {
    id: 'aws-certified-ai-practitioner',
    groups: [3, 3, 4, 2, 2],
    skillsPerGroup: [5, 6, 6, 6, 4, 4, 6, 5, 3, 5, 7, 4, 5, 3],
    scoredByDomain: [10, 12, 14, 7, 7],
    unscored: 15,
    minutes: 90,
    video: 'WZeZZ8_W-M4',
    segments: 16,
    duration: '14:58:48',
  },
  {
    id: 'microsoft-azure-data-fundamentals',
    groups: [4, 2, 2, 3],
    skillsPerGroup: [3, 3, 2, 3, 4, 2, 3, 2, 3, 2, 3],
    scoredByDomain: [13, 10, 9, 13],
    unscored: 0,
    minutes: 45,
    video: 'P3qmqUZJ7l0',
    segments: 22,
    duration: '4:47:36',
  },
  {
    id: 'aws-certified-cloud-practitioner',
    groups: [4, 4, 8, 3],
    scoredByDomain: [12, 15, 17, 6],
    unscored: 15,
    minutes: 90,
    video: '7HKot-brXFE',
    segments: 30,
    duration: '13:46:27',
  },
  {
    id: 'microsoft-azure-fundamentals',
    groups: [3, 4, 4],
    skillsPerGroup: [7, 4, 4, 7, 6, 6, 8, 4, 3, 5, 3],
    scoredByDomain: [15, 22, 18],
    unscored: 0,
    minutes: 45,
    video: '5abffC-K40c',
    segments: 20,
    duration: '8:21:49',
  },
];

for (const spec of courses) {
  test(spec.id + ' covers its blueprint in every assessment and publishes the scored references', () => {
    const course = catalog.get(spec.id);
    const [guide, ...lessons] = course.modules;
    const groups = spec.groups.flatMap((count, domain) =>
      Array.from({ length: count }, (_, index) => (domain + 1) + '.' + (index + 1)));
    assert.deepEqual(lessons.flatMap(lesson => lesson.objectives), groups);
    assert.equal(course.exams.length, 2);
    const domainKeys = Object.keys(course.domains);
    for (const paper of course.exams) {
      const scored = paper.questions.filter(q => !q.unscored);
      assert.equal(paper.minutes, spec.minutes);
      assert.equal(paper.questions.length - scored.length, spec.unscored);
      assert.deepEqual(domainKeys.map(domain => scored.filter(q => q.domain === domain).length), spec.scoredByDomain);
      assert.ok(scored.some(q => Array.isArray(q.a)));
      for (const q of paper.questions) {
        assert.ok(groups.includes(q.task));
        assert.equal(q.domain, domainKeys[Number(q.task[0]) - 1]);
        assert.equal(q.o.length, Array.isArray(q.a) ? 5 : 4);
      }
    }

    const rows = new Map([...guide.body.matchAll(/<tr data-(?:task|skill)="([\d.]+)">(.+?)<\/tr>/g)]
      .map(([, id, html]) => [id, html]));
    assert.equal(rows.size, groups.length + (spec.skillsPerGroup?.reduce((a, b) => a + b, 0) ?? 0));
    for (const [index, lesson] of lessons.entries()) {
      const group = groups[index];
      const skills = Array.from({ length: spec.skillsPerGroup?.[index] ?? 0 }, (_, i) => group + '.' + (i + 1));
      assert.deepEqual(lesson.skills ?? [], skills);
      assert.ok(lesson.questions.length >= 5);
      assert.equal((lesson.body.match(/class="worked-case"/g) ?? []).length, 2);
      for (const id of [group, ...skills]) {
        const anchor = (id === group ? 'task-' : 'skill-') + id.replaceAll('.', '-');
        assert.ok(lesson.body.includes('id="' + anchor + '"'));
        const row = rows.get(id);
        assert.ok(row.includes('href="./' + lesson.id + '#' + anchor + '"'));
        const references = (questions) => {
          const numbers = questions.flatMap((q, i) =>
            !q.unscored && (q.task === id || q.skills?.includes(id)) ? [i + 1] : []);
          assert.ok(numbers.length, 'Missing scored item for ' + id);
          return numbers.join(', ');
        };
        const quiz = '<a href="./' + lesson.id + '#practice">' + references(lesson.questions) + '</a>';
        const mocks = course.exams.map(exam => '<td>' + references(exam.questions) + '</td>').join('');
        assert.ok(row.includes(quiz + '</td>' + mocks), 'Broken question references for ' + id);
      }
    }
    const chapterRows = [...guide.body.matchAll(/<tr><th scope="row"><a href="https:\/\/www.youtube.com\/watch\?v=([\w-]+)&amp;t=(\d+)s">[^<]+<\/a><br>([\d:]+)–([\d:]+)<\/th>/g)];
    assert.equal(chapterRows.length, spec.segments);
    let previousEnd = '0:00:00';
    for (const [, video, seconds, start, end] of chapterRows) {
      assert.equal(video, spec.video);
      assert.equal(start, previousEnd);
      assert.equal(Number(seconds), start.split(':').reduce((value, part) => value * 60 + Number(part), 0));
      previousEnd = end;
    }
    assert.equal(previousEnd, spec.duration);
  });
}
