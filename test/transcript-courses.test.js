import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../app/catalog.js';
import { esc } from '../app/ui.js';

const catalog = loadCatalog();
const courses = [
  'microsoft-azure-database-administrator-associate',
  'databricks-generative-ai-engineer-associate',
  'microsoft-security-operations-analyst-associate',
  'databricks-data-analyst-associate',
  'microsoft-azure-network-engineer-associate',
  'databricks-associate-developer-apache-spark',
  'salesforce-agentforce-specialist',
  'microsoft-copilot-and-agent-administration-fundamentals',
  'microsoft-azure-ai-fundamentals',
  'google-cloud-professional-machine-learning-engineer',
  'microsoft-power-platform-fundamentals',
  'snowflake-snowpro-core',
  'microsoft-security-compliance-and-identity-fundamentals',
  'servicenow-certified-system-administrator',
  'aws-certified-generative-ai-developer-professional',
  'google-cloud-generative-ai-leader',
  'aws-certified-security-specialty',
  'google-cloud-digital-leader',
  'google-cloud-associate-cloud-engineer',
  'cisco-ccna',
  'google-cloud-professional-data-engineer',
  'comptia-network-plus',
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

for (const [id, video, duration, chapters] of [
  ['microsoft-azure-database-administrator-associate', 'ApSJkVJXx5A', 12260, 27],
  ['databricks-generative-ai-engineer-associate', 'OgR8aa8FNLY', 8499, 22],
  ['microsoft-security-operations-analyst-associate', '3pN7jCd6laY', 6682, 18],
  ['databricks-data-analyst-associate', 'ithrNyUhnN8', 8702, 23],
  ['microsoft-azure-network-engineer-associate', 'z0JtdkDAoBM', 10576, 25],
  ['databricks-associate-developer-apache-spark', 'UW_pL0qpIoE', 9651, 25],
  ['salesforce-agentforce-specialist', 'mpAB_nU3TNg', 7700, 19],
  ['microsoft-copilot-and-agent-administration-fundamentals', 'IwjfpFtDRSI', 7952, 20],
  ['microsoft-azure-ai-fundamentals', '1Xs0dpS_1V8', 4453, 13],
  ['google-cloud-professional-machine-learning-engineer', 'HLIRDRTt868', 9635, 26],
  ['microsoft-power-platform-fundamentals', '0NGZ7p9nGUU', 3582, 12],
  ['snowflake-snowpro-core', 'JyX8ZEzzHvs', 13198, 33],
  ['microsoft-security-compliance-and-identity-fundamentals', 'DNBjtZef4EA', 7501, 19],
  ['servicenow-certified-system-administrator', 'YMemdtmUzxQ', 11084, 30],
  ['aws-certified-generative-ai-developer-professional', 'rB7JkxM3D-w', 33258, 20],
  ['google-cloud-generative-ai-leader', 'qm1FFrZ17EI', 29736, 31],
  ['aws-certified-security-specialty', 'NfBNqlYMOhU', 13255, 29],
  ['google-cloud-digital-leader', 'K5jfTXR8BRE', 11093, 28],
]) {
  test(id + ' links each guide skill to a passage inside the reviewed recording', () => {
    const [map, ...lessons] = catalog.get(id).modules;
    const index = map.body.split('<details id="transcript-index">')[1].split('</details>')[0];
    assert.equal((index.match(/<li>/g) ?? []).length, chapters);
    for (const lesson of lessons) {
      for (const [, skill, body] of lesson.body.matchAll(/<li id="(skill-[\d-]+)">([\s\S]*?)<\/li>/g)) {
        const href = body.match(/<a href="([^"]+)">Watch ([\d:]+)<\/a>/);
        assert.ok(href, skill);
        const offset = seconds(href[2]);
        assert.ok(offset >= 0 && offset < duration, skill);
        assert.equal(href[1], 'https://www.youtube.com/watch?v=' + video + '&amp;t=' + offset + 's', skill);
      }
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
    const recording = new URL(review.recording);
    const orientation = course.modules[0].body;
    assert.ok(orientation.includes('id="' + review.anchor + '"'), course.id);
    if (recording.pathname === '/playlist') {
      assert.ok(orientation.includes('href="' + esc(review.recording) + '"'), course.id);
      checkRecordingIndex(orientation, 'transcript-index');
    } else {
      assert.ok(orientation.includes(recording.searchParams.get('v') + '&amp;t='), course.id);
    }
  }
});

for (const [id, episodes, runtime] of [
  ['google-cloud-associate-cloud-engineer', 10, '6:16:14'],
  ['cisco-ccna', 126, '58:25:25'],
]) {
  test(id + ' indexes every reviewed video and both local labs', () => {
    const [map, ...lessons] = catalog.get(id).modules;
    const index = map.body.split('<details id="transcript-index">')[1].split('</details>')[0];
    const ids = [...index.matchAll(/<li><a href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]+)&amp;t=0s">/g)]
      .map(match => match[1]);
    assert.equal(ids.length, episodes);
    assert.equal(new Set(ids).size, episodes);
    assert.ok(index.includes('Reviewed runtime ' + runtime + '.'));
    for (const lesson of lessons) {
      const position = ids.indexOf(new URL(lesson.videoUrl).searchParams.get('v'));
      assert.ok(position >= 0, lesson.id);
      if (id === 'cisco-ccna') {
        const href = 'href="https://ccna-study-guide.vercel.app/course/jitl/' + position + '"';
        assert.ok(lesson.body.includes(href) && index.includes(href), lesson.id);
      }
    }
    const labs = lessons.filter(lesson => lesson.body.includes('id="local-lab"'));
    assert.equal(labs.length, 2);
    for (const lab of labs) assert.ok(map.body.includes('./' + lab.id + '#local-lab'));
  });
}

test('SnowPro teaches and assesses Openflow under automated ingestion', () => {
  const course = catalog.get('snowflake-snowpro-core');
  const lesson = course.modules.find(module => module.objectives?.includes('3.2'));
  assert.ok(lesson.body.includes('https://docs.snowflake.com/en/user-guide/data-integration/openflow/about'));
  assert.ok(lesson.body.includes('id="local-lab"'));
  assert.ok(lesson.questions.some(q => [q.a].flat().some(index => /Openflow/i.test(q.o[index]))));
  for (const paper of course.exams) {
    assert.ok(paper.questions.some(q => q.task === '3.2' && !q.unscored && /Openflow/i.test(q.q)));
  }
});

test('the Network+ index links every episode to its own instructor transcript', () => {
  const course = catalog.get('comptia-network-plus');
  const index = course.modules[0].body.split('<details id="transcript-index">')[1].split('</details>')[0];
  const episodes = [...index.matchAll(/<li><a href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]+)&amp;t=0s">[^<]+<\/a> · <a href="(https:\/\/www\.professormesser\.com\/[^"]+)">/g)];
  assert.equal(episodes.length, 87);
  assert.equal(new Set(episodes.map(match => match[1])).size, 87);
  assert.equal(new Set(episodes.map(match => match[2])).size, 87);
  for (const [, video, transcript] of episodes.slice(1)) {
    const lessons = course.modules.slice(1).filter(lesson => lesson.body.includes(transcript));
    assert.equal(lessons.length, 1, transcript);
    assert.ok(lessons[0].body.includes(video + '&amp;t=0s'));
  }
});

for (const [id, skillCounts] of [
  ['microsoft-azure-database-administrator-associate', [9, 5, 8, 8, 6, 6, 6, 8, 9, 3, 4, 4, 4, 7, 7]],
  ['databricks-generative-ai-engineer-associate', [3, 3, 4, 4, 3, 3, 4, 3, 5, 5, 5, 4, 5, 5]],
  ['microsoft-security-operations-analyst-associate', [5, 6, 4, 7, 5, 5, 5, 4, 3, 3, 3, 4]],
  ['databricks-data-analyst-associate', [3, 3, 2, 4, 5, 3, 3, 3, 4, 4, 2, 3]],
  ['microsoft-azure-network-engineer-associate', [10, 7, 10, 7, 9, 9, 13, 7, 11, 10, 9, 6, 4, 10, 7, 7]],
  ['databricks-associate-developer-apache-spark', [3, 4, 2, 2, 4, 3, 3, 3, 2, 2, 2, 2]],
  ['salesforce-agentforce-specialist', [3, 3, 2, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2]],
  ['microsoft-copilot-and-agent-administration-fundamentals', [6, 5, 9, 4, 4, 8, 3, 6, 4, 4]],
  ['microsoft-azure-ai-fundamentals', [6, 3, 5, 5, 3, 3, 4]],
  ['google-cloud-professional-machine-learning-engineer', [5, 4, 4, 3, 3, 4, 6, 2, 5, 5, 3, 2, 3, 3]],
  ['microsoft-power-platform-fundamentals', [7, 5, 5, 4, 3, 2, 3, 5, 3]],
  ['snowflake-snowpro-core', [4, 3, 6, 6, 6, 7, 11, 11, 3, 8, 6, 5, 8, 4, 3, 5, 4, 5, 4]],
  ['microsoft-security-compliance-and-identity-fundamentals', [5, 6, 3, 3, 2, 4, 7, 4, 2, 8, 2, 3, 6, 3]],
  ['servicenow-certified-system-administrator', [3, 1, 1, 2, 2, 3, 2, 2, 1, 1, 2, 1, 1, 1, 1, 2, 3, 1]],
  ['aws-certified-generative-ai-developer-professional', [3, 4, 4, 5, 6, 6, 7, 3, 5, 4, 6, 5, 3, 4, 3, 4, 6, 6, 9, 5]],
  ['google-cloud-generative-ai-leader', [9, 3, 5, 4, 7, 3, 2, 3, 3, 3, 3, 4, 5, 3, 4]],
  ['aws-certified-security-specialty', [5, 6, 2, 4, 5, 4, 7, 5, 3, 5, 3, 4, 5, 5, 4, 3]],
  ['google-cloud-digital-leader', [4, 4, 6, 4, 4, 6, 6, 2, 5, 3, 7, 8, 5, 5]],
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
