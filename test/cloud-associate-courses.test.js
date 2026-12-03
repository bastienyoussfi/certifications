import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../app/catalog.js';

const catalog = loadCatalog();
const courses = [
  { id: 'microsoft-azure-database-administrator-associate', minutes: 100, unscored: 0,
    topics: [3, 3, 3, 3, 3], scored: [9, 11, 11, 8, 11] },
  { id: 'databricks-generative-ai-engineer-associate', minutes: 90, unscored: 0,
    topics: [2, 2, 4, 3, 1, 2], scored: [6, 6, 14, 10, 4, 5] },
  { id: 'microsoft-security-operations-analyst-associate', minutes: 100, unscored: 0,
    topics: [5, 4, 3], scored: [21, 18, 11] },
  { id: 'databricks-data-analyst-associate', minutes: 90, unscored: 0, singleChoiceOnly: true,
    topics: [1, 1, 1, 2, 2, 2, 1, 1, 1], scored: [5, 4, 2, 9, 7, 7, 5, 2, 4] },
  { id: 'microsoft-azure-network-engineer-associate', minutes: 100, unscored: 0,
    topics: [4, 4, 3, 2, 3], scored: [14, 11, 9, 7, 9] },
  { id: 'databricks-associate-developer-apache-spark', minutes: 90, unscored: 0, singleChoiceOnly: true,
    topics: [2, 2, 3, 1, 2, 1, 1], scored: [9, 9, 14, 5, 4, 2, 2] },
  { id: 'salesforce-agentforce-specialist', minutes: 105, unscored: 0, singleChoiceOnly: true,
    topics: [3, 2, 4, 2, 1, 1], scored: [12, 12, 21, 6, 6, 3] },
  { id: 'microsoft-copilot-and-agent-administration-fundamentals', minutes: 45, unscored: 0,
    topics: [3, 4, 3], scored: [16, 19, 15] },
  { id: 'microsoft-azure-ai-fundamentals', minutes: 45, unscored: 0,
    topics: [3, 4], scored: [21, 29] },
  { id: 'google-cloud-professional-machine-learning-engineer', minutes: 120, unscored: 0, singleChoiceOnly: true,
    topics: [2, 3, 3, 2, 2, 2], scored: [7, 9, 11, 11, 10, 7] },
  { id: 'microsoft-power-platform-fundamentals', minutes: 45, unscored: 0,
    topics: [1, 2, 2, 2, 2], scored: [4, 12, 11, 11, 12] },
  { id: 'snowflake-snowpro-core', minutes: 115, unscored: 0,
    topics: [6, 3, 3, 4, 3], scored: [31, 20, 18, 21, 10] },
  { id: 'microsoft-security-compliance-and-identity-fundamentals', minutes: 45, unscored: 0,
    topics: [2, 4, 4, 4], scored: [6, 14, 18, 12] },
  { id: 'servicenow-certified-system-administrator', minutes: 90, unscored: 0,
    topics: [2, 2, 4, 3, 5, 2], scored: [4, 6, 12, 12, 18, 8] },
  { id: 'aws-certified-generative-ai-developer-professional', minutes: 180, unscored: 10,
    topics: [6, 5, 4, 3, 2], scored: [20, 17, 13, 8, 7] },
  { id: 'google-cloud-generative-ai-leader', minutes: 90, unscored: 0, singleChoiceOnly: true,
    topics: [4, 5, 3, 3], scored: [15, 18, 10, 7] },
  { id: 'aws-certified-security-specialty', minutes: 170, unscored: 15,
    topics: [3, 2, 3, 2, 3, 3], scored: [8, 7, 9, 10, 9, 7] },
  { id: 'google-cloud-digital-leader', minutes: 90, unscored: 0,
    topics: [2, 3, 2, 3, 2, 2], scored: [9, 9, 9, 9, 9, 5] },
  { id: 'google-cloud-associate-cloud-engineer', minutes: 120, unscored: 0,
    topics: [2, 4, 4, 2], scored: [10, 15, 15, 10] },
  { id: 'cisco-ccna', minutes: 120, unscored: 0,
    topics: [13, 9, 5, 9, 10, 7], scored: [20, 20, 25, 10, 15, 10] },
  { id: 'google-cloud-professional-data-engineer', minutes: 120, unscored: 0,
    topics: [4, 3, 4, 3, 5], scored: [11, 12, 10, 8, 9] },
  { id: 'comptia-network-plus', minutes: 90, unscored: 0,
    topics: [8, 4, 5, 3, 5], scored: [12, 10, 9, 7, 12] },
  { id: 'microsoft-power-bi-data-analyst-associate', minutes: 100, unscored: 0,
    topics: [3, 3, 3, 2], scored: [14, 14, 13, 9] },
  { id: 'google-cloud-associate-data-practitioner', minutes: 120, unscored: 0, singleChoiceOnly: true,
    topics: [2, 3, 2, 4], scored: [17, 15, 10, 14] },
  { id: 'microsoft-fabric-analytics-engineer-associate', minutes: 100, unscored: 0,
    topics: [2, 3, 2], scored: [14, 23, 13] },
  { id: 'aws-certified-machine-learning-engineer-associate', minutes: 170, unscored: 0,
    topics: [3, 3, 3, 3], scored: [24, 20, 20, 21] },
  { id: 'aws-certified-data-engineer-associate', minutes: 130, unscored: 15,
    topics: [4, 4, 4, 5], scored: [17, 13, 11, 9] },
  { id: 'microsoft-fabric-data-engineer-associate', minutes: 100, unscored: 0,
    topics: [4, 3, 3], scored: [17, 17, 16] },
  { id: 'aws-certified-devops-engineer-professional', minutes: 180, unscored: 10,
    topics: [4, 3, 3, 3, 3, 3], scored: [14, 11, 10, 10, 9, 11] },
  { id: 'microsoft-azure-solutions-architect-expert', minutes: 100, unscored: 0,
    topics: [3, 3, 2, 4], scored: [14, 12, 8, 16] },
  { id: 'hashicorp-terraform-associate', minutes: 60, unscored: 0,
    topics: [1, 1, 1, 1, 1, 1, 1, 1], scored: [4, 6, 7, 9, 6, 7, 5, 6] },
  { id: 'aws-certified-cloudops-engineer-associate', minutes: 130, unscored: 15,
    topics: [3, 3, 2, 2, 3], scored: [11, 11, 11, 8, 9] },
  { id: 'aws-certified-developer-associate', minutes: 130, unscored: 15,
    topics: [3, 3, 3, 3], scored: [15, 13, 11, 11] },
  { id: 'microsoft-azure-administrator-associate', minutes: 100, unscored: 0,
    topics: [3, 3, 4, 3, 2], scored: [12, 10, 12, 9, 7] },
];

for (const spec of courses) {
  test(spec.id + ' maps every topic to its quiz and both weighted papers', () => {
    const course = catalog.get(spec.id);
    const [map, ...lessons] = course.modules;
    const domains = Object.keys(course.domains);
    const tasks = spec.topics.flatMap((size, domain) =>
      Array.from({ length: size }, (_, i) => (domain + 1) + '.' + (i + 1)));
    assert.deepEqual(lessons.flatMap(lesson => lesson.objectives), tasks);
    assert.equal(course.exams.length, 2);
    for (const paper of course.exams) {
      assert.equal(paper.minutes, spec.minutes);
      assert.equal(paper.questions.filter(q => q.unscored).length, spec.unscored);
      assert.deepEqual(domains.map(domain =>
        paper.questions.filter(q => q.domain === domain && !q.unscored).length), spec.scored);
      assert.equal(paper.questions.some(q => Array.isArray(q.a) && !q.unscored), !spec.singleChoiceOnly);
      for (const q of paper.questions) assert.ok(tasks.includes(q.task));
    }
    for (const lesson of lessons) {
      const [task] = lesson.objectives;
      const anchor = 'task-' + task.replace('.', '-');
      assert.ok(lesson.body.includes('id="' + anchor + '"'));
      assert.equal(lesson.questions.length, 3);
      assert.ok(lesson.questions.every(q => q.task === task && q.domain === lesson.domain));
      const cells = course.exams.map(paper => {
        assert.ok(paper.questions.some(q => q.task === task && !q.unscored));
        const numbers = paper.questions.flatMap((q, i) => q.task === task ? [i + 1] : []);
        return '<td>' + numbers.join(', ') + '</td>';
      });
      const row = map.body.split('<tr>').find(row => row.includes('./' + lesson.id + '#' + anchor + '"'));
      assert.ok(row?.includes('./' + lesson.id + '#practice"'));
      assert.ok(row.includes(cells.join('')), 'Wrong paper references for ' + task);
    }
  });
}
