import { expect } from '@playwright/test';
import { loadCatalog } from '../app/catalog.js';
import { test } from './fixtures.js';

const catalog = loadCatalog();
for (const [id, lab] of [
  ['microsoft-azure-database-administrator-associate', 'compare-query-plans'],
  ['databricks-generative-ai-engineer-associate', 'evaluate-retrieval'],
  ['microsoft-security-operations-analyst-associate', 'reconstruct-an-incident'],
  ['databricks-data-analyst-associate', 'reconcile-sql-results'],
  ['microsoft-azure-network-engineer-associate', 'trace-vnet-routing'],
  ['databricks-associate-developer-apache-spark', 'preserve-grain-in-joins'],
  ['salesforce-agentforce-specialist', 'verify-channel-and-action-access'],
  ['microsoft-copilot-and-agent-administration-fundamentals', 'limit-sharepoint-oversharing'],
  ['microsoft-azure-ai-fundamentals', 'connect-models-and-agents'],
  ['google-cloud-professional-machine-learning-engineer', 'build-point-in-time-features'],
  ['microsoft-power-platform-fundamentals', 'build-a-reliable-flow'],
  ['snowflake-snowpro-core', 'route-ingestion-with-openflow'],
  ['microsoft-security-compliance-and-identity-fundamentals', 'evaluate-access-policies'],
  ['servicenow-certified-system-administrator', 'reconcile-an-import'],
  ['aws-certified-generative-ai-developer-professional', 'evaluate-retrieval-and-answers'],
  ['google-cloud-generative-ai-leader', 'measure-pilot-value'],
  ['aws-certified-security-specialty', 'reconstruct-an-event'],
  ['google-cloud-digital-leader', 'measure-service-reliability'],
  ['google-cloud-associate-cloud-engineer', 'evaluate-iam'],
  ['cisco-ccna', 'select-forwarding-path'],
  ['google-cloud-professional-data-engineer', 'replay-a-partition'],
  ['comptia-network-plus', 'allocate-ipv4-subnets'],
  ['microsoft-power-bi-data-analyst-associate', 'test-viewer-access'],
  ['google-cloud-associate-data-practitioner', 'train-and-evaluate'],
  ['microsoft-fabric-analytics-engineer-associate', 'release-and-lineage'],
  ['aws-certified-machine-learning-engineer-associate', 'promotion-and-rollback'],
  ['aws-certified-data-engineer-associate', 'capture-events'],
  ['microsoft-fabric-data-engineer-associate', 'incremental-loads'],
]) {
  test(id + ' connects public sources, the lab and a scored quiz', async ({ page }) => {
    const course = catalog.get(id);
    const root = '/courses/' + id;
    const lesson = course.modules.find(module => module.id === lab);
    await page.goto(root + '/resources');
    const sources = page.getByRole('region', { name: 'How this course was sourced' });
    await expect(sources.getByRole('link', { name: 'Official exam guide' })).toHaveAttribute('href', course.sources.find(s => s.official).url);
    await page.getByRole('link', { name: 'Transcript and lesson map' }).click();
    await expect(page.locator(':target')).toHaveText('Map the exam guide to the recording');
    await page.locator('a[href="./' + lab + '#local-lab"]').click();
    await expect(page.locator(':target')).toBeVisible();
    await page.getByRole('button', { name: 'Start quiz' }).click();
    for (const [index, item] of lesson.questions.entries()) {
      await page.getByText(item.o[item.a], { exact: true }).click();
      await page.getByRole('button', { name: 'Check answer' }).click();
      await page.getByRole('button', { name: index === lesson.questions.length - 1 ? 'View results' : 'Next question' }).click();
    }
    await expect(page.getByRole('heading', { name: '3 of 3 correct' })).toBeVisible();
    await page.goto(root + '/exams');
    await expect(page.getByRole('button', { name: 'Start exam' })).toHaveCount(2);
    await page.getByRole('button', { name: 'Start exam' }).first().click();
    const first = course.exams[0].questions[0];
    const question = page.getByRole('group', { name: first.q });
    await expect(question).toBeVisible();
    if (Array.isArray(first.a)) {
      for (const index of first.a) await question.getByRole('checkbox', { name: first.o[index] }).check();
    }
  });
}
