import { expect } from '@playwright/test';
import { test } from './fixtures.js';
import { loadCatalog } from '../app/catalog.js';
import paper from '../courses/anthropic-claude-certified-architect-foundations/exams/service-and-delivery.json' with { type: 'json' };
import quiz from '../courses/anthropic-claude-certified-architect-foundations/modules/research-coordinator.json' with { type: 'json' };

const architect = '/courses/anthropic-claude-certified-architect-foundations';

test('Associate Cloud Engineer precedes the dated CCNA v1.1 entry', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#google-cloud-associate-cloud-engineer + #cisco-ccna')).toHaveCount(1);
    await expect(page.locator('#cisco-ccna')).toContainText('February 2, 2027');
  }
  await page.goto('/courses/cisco-ccna/exams');
  await expect(page.locator('main')).toContainText('February 2, 2027');
});

test('DP-300 immediately precedes Databricks Generative AI Engineer Associate in both directories', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#microsoft-azure-database-administrator-associate + #databricks-generative-ai-engineer-associate')).toHaveCount(1);
  }
});

test('SC-200 immediately precedes Databricks Data Analyst Associate in both directories', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#microsoft-security-operations-analyst-associate + #databricks-data-analyst-associate')).toHaveCount(1);
  }
});

test('AZ-700 immediately precedes Databricks Spark developer in both directories', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#microsoft-azure-network-engineer-associate + #databricks-associate-developer-apache-spark')).toHaveCount(1);
  }
});

test('Agentforce Specialist immediately precedes AB-900', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#salesforce-agentforce-specialist + #microsoft-copilot-and-agent-administration-fundamentals')).toHaveCount(1);
  }
});

test('AI-901 immediately precedes Professional Machine Learning Engineer', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#microsoft-azure-ai-fundamentals + #google-cloud-professional-machine-learning-engineer')).toHaveCount(1);
  }
});

test('PL-900 immediately precedes SnowPro Core', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#microsoft-power-platform-fundamentals + #snowflake-snowpro-core')).toHaveCount(1);
  }
});

test('SC-900 immediately precedes ServiceNow CSA', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#microsoft-security-compliance-and-identity-fundamentals + #servicenow-certified-system-administrator')).toHaveCount(1);
  }
});

test('AIP-C01 immediately precedes Google Cloud Generative AI Leader', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#aws-certified-generative-ai-developer-professional + #google-cloud-generative-ai-leader')).toHaveCount(1);
  }
});

test('AWS Security Specialty immediately precedes Google Cloud Digital Leader', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#aws-certified-security-specialty + #google-cloud-digital-leader')).toHaveCount(1);
  }
});

test('Professional Data Engineer immediately precedes Network+ in the catalog and exam directory', async ({ page }) => {
  for (const path of ['/courses', '/exams']) {
    await page.goto(path);
    await expect(page.locator('#google-cloud-professional-data-engineer + #comptia-network-plus')).toHaveCount(1);
  }
});

test('every course pairs its logo with an official resource and the independent-study notice', async ({ page }) => {
  await page.goto('/courses');
  await expect(page.getByRole('link', { name: 'Let’s Get Certified home' }).first()).toBeVisible();
  const courses = loadCatalog();
  await expect(page.locator('.directory-item .course-logo')).toHaveCount(courses.size);
  for (const course of courses.values()) {
    await page.goto('/courses/' + course.id);
    await expect(page.locator('.course-kicker .logo-' + course.logo)).toBeVisible();
    await expect(page.locator('.official-reference a')).toHaveAttribute('href', course.sources.find(s => s.official).url);
    await expect(page.locator('footer')).toContainText('not affiliated with or endorsed');
    await expect(page.locator('footer')).toContainText('do not guarantee a passing score');
  }
});

test('native filters compose, survive reload, support Back and clear without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 320, height: 740 } });
  try {
    const page = await context.newPage();
    await page.goto('/');
    const initialCount = await page.locator('.directory-item').count();
    const provider = page.getByRole('combobox', { name: 'Provider', exact: true });
    await provider.selectOption('Anthropic');
    await page.getByRole('combobox', { name: 'Course type' }).selectOption('Certification prep');
    await page.getByRole('combobox', { name: 'Level', exact: true }).selectOption('Foundations');
    await page.getByLabel('Search courses').fill('mcp');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.locator('.directory-item')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Claude Certified Architect – Foundations' })).toBeVisible();
    await page.reload();
    await expect(provider).toHaveValue('Anthropic');
    await page.getByRole('combobox', { name: 'Course type' }).selectOption('Skills course');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByText(/No courses match/)).toBeVisible();
    await page.goBack();
    await expect(page.locator('.directory-item')).toHaveCount(1);
    await page.getByRole('link', { name: 'Clear filters' }).click();
    await expect(page.locator('.directory-item')).toHaveCount(initialCount);
    await page.getByRole('combobox', { name: 'Course type' }).selectOption('Skills course');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await page.getByRole('link', { name: 'Explore course' }).click();
    await page.getByRole('link', { name: 'Start learning' }).click();
    await expect(page.getByRole('heading', { name: 'Filter and sort a result', exact: true })).toBeVisible();
  } finally { await context.close(); }
});

test('a multiple-response exam item saves partial choices, clears, resumes and scores by exact set', async ({ page }) => {
  const index = paper.findIndex(q => Array.isArray(q.a));
  const item = paper[index];
  await page.goto(architect + '/exams');
  await page.getByRole('article').filter({ hasText: 'Service and delivery' }).getByRole('button', { name: 'Start exam' }).click();
  await page.getByRole('button', { name: 'Question ' + (index + 1) + ', unanswered', exact: true }).click();
  const choices = item.a.map(i => page.locator('label.option').filter({ hasText: item.o[i] }));
  await choices[0].click();
  await expect(page.getByRole('status')).toHaveText('Answer saved');
  await expect(page.locator('[data-answered-count]')).toHaveText('0');
  await page.reload();
  await expect(choices[0].getByRole('checkbox')).toBeChecked();
  await choices[0].click();
  await expect(page.getByRole('status')).toHaveText('Answer saved');
  await page.reload();
  await expect(choices[0].getByRole('checkbox')).not.toBeChecked();
  for (const choice of choices) await choice.click();
  await expect(page.locator('[data-answered-count]')).toHaveText('1');
  await page.goto('/progress');
  await page.getByRole('link', { name: 'Resume exam', exact: true }).click();
  for (const choice of choices) await expect(choice.getByRole('checkbox')).toBeChecked();
  await page.getByRole('button', { name: 'Review and submit' }).click();
  await expect(page.getByText(/answered 1 of 60/)).toBeVisible();
  await page.getByRole('button', { name: 'Submit exam' }).click();
  await expect(page.getByRole('heading', { name: '1 of 60 correct' })).toBeVisible();
  const review = page.locator('details.review').filter({ hasText: item.q });
  await review.locator('summary').click();
  for (const i of item.a) await expect(review).toContainText(item.o[i]);
  await review.getByRole('link', { name: 'Review task ' + item.task, exact: false }).click();
  await expect(page.locator(':target')).toContainText(item.task);
});

test('a module quiz validates the required selection count and explains an incorrect set', async ({ page }) => {
  await page.goto(architect + '/modules/research-coordinator');
  await page.getByRole('button', { name: 'Start quiz' }).click();
  for (const [i, item] of quiz.entries()) {
    const label = text => page.locator('label.option').filter({ hasText: text });
    if (Array.isArray(item.a)) {
      await label(item.o[item.a[0]]).click();
      await page.getByRole('button', { name: 'Check answer' }).click();
      await expect(page.locator('#feedback')).toHaveCount(0);
      const wrong = item.o.find((_, j) => !item.a.includes(j));
      await label(wrong).click();
    } else {
      await label(item.o[item.a]).click();
    }
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(page.locator('#feedback')).toContainText(Array.isArray(item.a) ? 'Correct answer:' : 'Correct.');
    await page.getByRole('button', { name: i === quiz.length - 1 ? 'View results' : 'Next question' }).click();
  }
  const correctCount = quiz.filter(item => !Array.isArray(item.a)).length;
  expect(correctCount).toBeLessThan(quiz.length);
  await expect(page.getByRole('heading', { name: `${correctCount} of ${quiz.length} correct` })).toBeVisible();
});

test('Professional practice keeps all 70 items navigable and counts only scored answers in results and history', async ({ page }) => {
  const professional = '/courses/anthropic-claude-certified-architect-professional';
  const { default: bank } = await import('../courses/anthropic-claude-certified-architect-professional/exams/design-review.json', { with: { type: 'json' } });
  await page.goto('/courses?provider=Anthropic&level=Professional');
  await expect(page.locator('.directory-item')).toHaveCount(1);
  await page.getByRole('link', { name: 'Explore course' }).click();
  await page.getByRole('link', { name: 'View mock exams' }).click();
  await page.getByRole('article').filter({ hasText: 'Architecture design review' }).getByRole('button', { name: 'Start exam' }).click();
  const attempt = page.url();
  for (const unscored of [true, false]) {
    const index = bank.findIndex(q => Boolean(q.unscored) === unscored && Number.isInteger(q.a));
    const item = bank[index];
    await page.getByRole('button', { name: 'Question ' + (index + 1) + ', unanswered', exact: true }).click();
    await expect(page.locator('fieldset')).not.toContainText('Unscored practice item');
    await page.locator('label.option').filter({ hasText: item.o[item.a] }).click();
    await expect(page.getByRole('status')).toHaveText('Answer saved');
  }
  await page.getByRole('button', { name: 'Question 70, unanswered', exact: true }).click();
  await expect(page.locator('#question-number')).toHaveText('Question 70 / 70');
  await page.getByRole('button', { name: 'Review and submit' }).click();
  await expect(page.getByText(/answered 2 of 70/)).toBeVisible();
  await page.getByRole('button', { name: 'Submit exam' }).click();
  await expect(page.getByRole('heading', { name: '1 of 60 correct' })).toBeVisible();
  await expect(page.locator('details.review')).toHaveCount(70);
  await expect(page.locator('details.review').filter({ hasText: 'Unscored practice item' })).toHaveCount(10);
  const review = page.locator('details.review').first();
  await review.locator('summary').click();
  await review.getByRole('link', { name: /Review task/ }).click();
  await expect(page).toHaveURL(new RegExp(professional + '/modules/.+#task-'));
  await page.goto('/progress');
  await expect(page.locator('.history').getByText('2%', { exact: true })).toBeVisible();
  await page.goto(attempt);
  await expect(page.getByRole('heading', { name: '1 of 60 correct' })).toBeVisible();
});
