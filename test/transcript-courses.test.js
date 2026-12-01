import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../app/catalog.js';
import { esc } from '../app/ui.js';

const catalog = loadCatalog();
const courses = [
  'aws-certified-cloudops-engineer-associate',
  'aws-certified-developer-associate',
  'aws-certified-devops-engineer-professional',
  'github-administration',
  'github-advanced-security',
  'github-copilot',
  'hashicorp-terraform-associate',
  'microsoft-azure-administrator-associate',
  'microsoft-azure-solutions-architect-expert',
];

const seconds = timestamp => timestamp.split(':').reduce((total, part) => total * 60 + Number(part), 0);

function checkRecordingIndex(html, id) {
  const index = html.split('<details id="' + id + '">')[1].split('</details>')[0];
  const ends = new Map();
  for (const match of index.matchAll(/<li><a href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]+)&amp;t=(\d+)s">(?:Episode \d+ · )?([\d:]+)–([\d:]+)/g)) {
    const [, video, offset, start, end] = match;
    assert.equal(seconds(start), ends.get(video) ?? 0);
    assert.equal(seconds(start), Number(offset));
    assert.ok(seconds(end) > seconds(start));
    ends.set(video, seconds(end));
  }
  assert.ok(ends.size, 'Missing timestamp ranges in ' + id);
  const runtime = index.match(/Reviewed runtime ([\d:]+)\./);
  assert.ok(runtime, 'Missing recording duration in ' + id);
  assert.equal([...ends.values()].reduce((total, end) => total + end, 0), seconds(runtime[1]));
}

for (const id of courses) {
  test(id + ' connects every topic to its recording and worked question', () => {
    const course = catalog.get(id);
    const [orientation, ...lessons] = course.modules;
    assert.ok(orientation.body.includes('id="recording-map"'));
    assert.ok(orientation.body.includes('id="transcript-index"'));
    checkRecordingIndex(orientation.body, 'transcript-index');
    if (orientation.body.includes('id="current-transcript"')) {
      checkRecordingIndex(orientation.body, 'current-transcript');
    }
    assert.ok(course.preparation.cases.some(item => item.lessonSection?.id === 'recording-case'));

    for (const lesson of lessons) {
      const video = new URL(lesson.videoUrl);
      assert.equal(video.origin, 'https://www.youtube.com');
      assert.equal(video.pathname, '/watch');
      assert.match(video.searchParams.get('v') ?? '', /^[\w-]{11}$/);
      assert.match(video.searchParams.get('t') ?? '', /^\d+s$/);
      const href = 'href="' + esc(lesson.videoUrl) + '"';
      assert.ok(orientation.body.includes(href), lesson.id + ' missing from the recording map');
      assert.ok(orientation.body.includes('href="./' + lesson.id + '#recording-case"'));
      const start = lesson.body.indexOf('id="recording-case"');
      assert.ok(start >= 0, lesson.id + ' missing its recording case');
      const section = lesson.body.slice(start).split('</section>')[0];
      assert.ok(section.includes(href), lesson.id + ' has a different recording in its case');
      assert.ok(section.includes('<details>'), lesson.id + ' missing its worked answer');
    }
  });
}
