import { expect } from '@playwright/test';
import { test } from './fixtures.js';
import questions from '../courses/databricks-data-engineer-associate/modules/data-basics.json' with { type: 'json' };

const course = '/courses/databricks-data-engineer-associate';

async function startExam(page) {
  await page.goto('/exams');
  const exam = page.getByRole('article').filter({ hasText: 'Pipeline delivery' });
  await exam.getByRole('button', { name: 'Start exam' }).click();
  await expect(page.getByRole('region', { name: 'Question 01 / 45' })).toBeVisible();
}

async function expectPhoneLayout(page, theme) {
  await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
  const bounds = await page.evaluate(() => {
    const root = document.documentElement;
    const nav = document.querySelector('nav[aria-label="Main navigation"]');
    const area = nav.getBoundingClientRect();
    return {
      viewport: window.innerWidth,
      overflow: root.scrollWidth - root.clientWidth,
      clippedLinks: [...nav.querySelectorAll('a')].filter(link => {
        const rect = link.getBoundingClientRect();
        return rect.width === 0 || rect.left < area.left - 1 ||
          rect.right > Math.min(area.right, root.clientWidth) + 1;
      }).map(link => link.textContent),
    };
  });
  expect(bounds, page.url()).toEqual({ viewport: 320, overflow: 0, clippedLinks: [] });
}

test.describe('320px touch viewport', () => {
  test.use({ viewport: { width: 320, height: 740 }, hasTouch: true });

  for (const timing of ['after autosave', 'during autosave']) {
    test('Save and continue advances on the first tap ' + timing, async ({ page }) => {
      await startExam(page);
      const heldSave = Promise.withResolvers();
      if (timing === 'during autosave') {
        await page.route('**/attempts/*', async route => {
          const fields = new URLSearchParams(route.request().postData());
          if (fields.get('go') === 'save') await heldSave.promise;
          await route.continue();
        });
      }
      const choice = page.getByRole('radio').first();
      const answer = await choice.getAttribute('value');
      await page.locator('label.option').first().tap();
      try {
        const status = timing === 'after autosave' ? 'Answer saved' : 'Saving answer…';
        await expect(page.getByRole('status')).toHaveText(status);
        await page.getByRole('button', { name: 'Save and continue' }).tap();
        if (timing === 'during autosave')
          await expect(page.getByRole('region', { name: 'Question 01 / 45' })).toBeVisible();
      } finally {
        heldSave.resolve();
      }

      await expect(page.getByRole('region', { name: 'Question 02 / 45' })).toBeVisible();
      await expect(page.getByText('1 of 45 answered', { exact: true })).toBeVisible();
      await page.reload();
      await page.getByRole('button', { name: 'Question 1, answered', exact: true }).tap();
      await expect(page.locator('input[name="answer"]:checked')).toHaveValue(answer);
    });
  }

  for (const theme of ['light', 'dark']) {
    test('course, exams and progress fit in ' + theme + ' theme', async ({ page }) => {
      await page.goto(course);
      await page.getByLabel('Appearance').selectOption(theme);
      await expectPhoneLayout(page, theme);
      await page.getByRole('banner').getByRole('link', { name: 'Create account' }).click();
      await expectPhoneLayout(page, theme);
      await page.getByLabel('Email address').fill('mobile@example.test');
      await page.getByLabel('Password', { exact: true }).fill('temporary test passphrase');
      await page.getByRole('button', { name: 'Create account' }).click();
      await expect(page.getByRole('link', { name: 'My account' })).toBeVisible();
      await expectPhoneLayout(page, theme);

      await page.goto(course + '/modules/data-basics');
      await expectPhoneLayout(page, theme);
      await page.getByRole('button', { name: 'Start quiz' }).click();
      for (const [i, question] of questions.entries()) {
        await page.getByText(question.o[question.a], { exact: true }).click();
        await page.getByRole('button', { name: 'Check answer' }).click();
        const next = i === questions.length - 1 ? 'View results' : 'Next question';
        await page.getByRole('button', { name: next }).click();
      }
      const score = questions.length + ' of ' + questions.length + ' correct';
      await expect(page.getByRole('heading', { name: score })).toBeVisible();
      await expectPhoneLayout(page, theme);

      await page.goto('/exams');
      await expectPhoneLayout(page, theme);
      const card = page.getByRole('article').filter({ hasText: 'Pipeline delivery' });
      for (const label of ['45 questions', '90 minutes']) {
        const item = card.getByText(label, { exact: true });
        const aligned = await item.evaluate(el => {
          const icon = el.querySelector('svg').getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(el.lastChild);
          const lines = range.getClientRects();
          const iconCenter = icon.top + icon.height / 2;
          return lines.length === 1 && iconCenter >= lines[0].top && iconCenter <= lines[0].bottom;
        });
        expect(aligned, label + ' should stay on one line with its icon').toBe(true);
      }
      await card.getByRole('button', { name: 'Start exam' }).click();
      await expectPhoneLayout(page, theme);
      await page.getByRole('link', { name: 'Back to my progress' }).click();
      await expectPhoneLayout(page, theme);
      const history = page.locator('.history');
      for (const label of ['100%', 'Resume']) {
        const status = history.getByText(label, { exact: true });
        await expect(status).toBeVisible();
        // Measure the rendered text, even if the containing row has extra height.
        const lines = await status.evaluate(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getClientRects().length;
        });
        expect(lines, label).toBe(1);
      }
    });
  }
});

test('short and long exam questions open at the same position on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await startExam(page);
  const positions = [];
  for (const n of [24, 30]) {
    await page.getByRole('button', { name: 'Question ' + n + ', unanswered', exact: true }).click();
    const question = page.getByRole('region', { name: 'Question ' + n + ' / 45' });
    await expect(question).toBeVisible();
    positions.push(await question.boundingBox());
  }
  expect(Math.abs(positions[0].height - positions[1].height)).toBeGreaterThan(10);
  expect(Math.abs(positions[0].y - positions[1].y)).toBeLessThanOrEqual(1);
});

test('the mock exams link keeps readable contrast as the theme changes', async ({ page }) => {
  await page.goto(course);
  const picker = page.getByLabel('Appearance');
  const button = page.getByRole('link', { name: 'View mock exams' });
  await picker.selectOption('light');
  for (const theme of ['dark', 'light']) {
    // Sample in the change event's task, before a brief low-contrast frame can disappear.
    await button.evaluate(async el => {
      getComputedStyle(el).backgroundColor;
      await Promise.all(el.getAnimations().map(animation => animation.finished));
      document.addEventListener('change', () => {
        const style = getComputedStyle(el);
        window.buttonColorsOnChange = [style.color, style.backgroundColor];
      }, { once: true });
    });
    const before = await button.boundingBox();
    await picker.selectOption(theme);
    await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
    expect(await button.boundingBox()).toEqual(before);
    const colors = await page.evaluate(() => window.buttonColorsOnChange);
    const luminances = colors.map(rgb => {
      const [r, g, b] = rgb.match(/\d+(?:\.\d+)?/g).map(Number).map(n => n / 255)
        .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    });
    const contrast = (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
    expect(contrast, theme + ' first-frame contrast').toBeGreaterThanOrEqual(4.5);
  }
});

for (const width of [320, 1440]) {
  test('checking a quiz answer stays in place and Next starts at the top at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 900 });
    await page.goto(course + '/modules/compute');
    await page.getByRole('button', { name: 'Start quiz' }).click();

    for (const [i, answer] of ['Job compute (or serverless jobs compute)', 'They cost more DBUs than all-purpose clusters'].entries()) {
      await page.getByText(answer, { exact: true }).click();
      const check = page.getByRole('button', { name: 'Check answer' });
      await check.scrollIntoViewIfNeeded();
      const before = await page.evaluate(() => window.scrollY);
      await check.click();
      const feedback = page.locator('#feedback');
      await expect(feedback).toContainText(i === 0 ? 'Correct.' : 'Correct answer:');
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
      await expect(feedback).toBeFocused();

      const next = page.getByRole('button', { name: 'Next question' });
      await next.focus();
      await next.press('Enter');
      await expect(page.locator('#question-number')).toContainText('Question 0' + (i + 2));
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expect(page.locator('h1')).toBeInViewport();
      await expect(page.locator('legend')).toBeInViewport();
    }
  });
}
