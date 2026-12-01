import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../app/catalog.js';
import { esc } from '../app/ui.js';

const catalog = loadCatalog();
const courses = [
  'microsoft-power-bi-data-analyst-associate',
  'google-cloud-associate-data-practitioner',
  'microsoft-fabric-analytics-engineer-associate',
  'aws-certified-machine-learning-engineer-associate',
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

test('every certification exposes its official exam guide and a working timestamped recording map', () => {
  for (const course of catalog.values()) {
    if (course.type !== 'Certification prep') continue;
    const review = course.transcriptReview;
    assert.ok(review?.edition, course.id);
    assert.ok(course.sources.some(source => source.official && source.url.startsWith('https://')), course.id);
    assert.ok(course.sources.some(source => source.url === review.recording), course.id);
    const video = new URL(review.recording).searchParams.get('v');
    const orientation = course.modules[0].body;
    assert.ok(orientation.includes('id="' + review.anchor + '"'), course.id);
    assert.ok(orientation.includes(video + '&amp;t='), course.id);
  }
});

for (const [id, skillCounts] of [
  ['microsoft-power-bi-data-analyst-associate', [4, 3, 10, 5, 8, 3, 11, 13, 6, 9, 6]],
  ['google-cloud-associate-data-practitioner', [4, 6, 3, 3, 6, 3, 6, 4, 3, 3, 3]],
  ['microsoft-fabric-analytics-engineer-associate', [5, 6, 5, 9, 4, 7, 5]],
  ['aws-certified-machine-learning-engineer-associate', [9, 9, 7, 8, 9, 10, 8, 11, 11, 6, 10, 9]],
  ['aws-certified-data-engineer-associate', [12, 10, 4, 11, 8, 6, 6, 6, 9, 6, 8, 5, 7, 6, 4, 5, 7]],
  ['microsoft-fabric-data-engineer-associate', [4, 3, 6, 3, 3, 9, 5, 4, 6, 6]],
]) {
  test(id + ' has a worked recording case and a checklist for every published skill', () => {
    const [orientation, ...lessons] = catalog.get(id).modules;
    checkRecordingIndex(orientation.body, 'transcript-index');
    assert.equal(lessons.length, skillCounts.length);
    for (const [i, lesson] of lessons.entries()) {
      const prefix = 'skill-' + lesson.objectives[0].replace('.', '-') + '-';
      const ids = [...lesson.body.matchAll(/<li id="(skill-[\d-]+)">/g)].map(match => match[1]);
      assert.deepEqual(ids, Array.from({ length: skillCounts[i] }, (_, index) => prefix + (index + 1)));
      const href = 'href="' + esc(lesson.videoUrl) + '"';
      assert.ok(orientation.body.includes(href), lesson.id);
      assert.ok(lesson.body.split('id="recording-case"')[1].split('</section>')[0].includes(href), lesson.id);
    }
    assert.equal(lessons.filter(lesson => lesson.body.includes('id="local-lab"')).length, 2);
  });
}

test('updated editions index the full recording and link each lesson to its exercise', () => {
  for (const course of catalog.values()) {
    if (course.transcriptReview?.anchor !== 'edition-recording') continue;
    const [orientation, ...lessons] = course.modules;
    checkRecordingIndex(orientation.body, 'edition-index');
    assert.ok(orientation.body.includes('id="transcript-evidence"'), course.id);
    for (const lesson of lessons) {
      const recording = new URL(lesson.videoUrl);
      assert.match(recording.searchParams.get('t'), /^\d+s$/);
      recording.searchParams.delete('t');
      assert.equal(recording.href, course.transcriptReview.recording);
      const href = 'href="' + esc(lesson.videoUrl) + '"';
      assert.ok(orientation.body.includes(href), lesson.id);
      assert.ok(orientation.body.includes('./' + lesson.id + '#edition-chapter'), lesson.id);
      assert.ok(lesson.body.split('id="edition-chapter"')[1].split('</section>')[0].includes(href), lesson.id);
    }
  }
});
