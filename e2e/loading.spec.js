import { expect } from '@playwright/test';
import { test } from './fixtures.js';

const course = '/courses/databricks-data-engineer-associate';
const lesson = course + '/modules/data-basics';
const script = '**/assets/study.js*';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.layoutShifts = [];
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) window.layoutShifts.push(entry.value);
    }).observe({ type: 'layout-shift', buffered: true });
  });
});

async function afterPaint(page) {
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function geometry(page) {
  return page.locator('body, body *:not(svg *)').evaluateAll(elements => elements.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [el.tagName, x, y, width, height];
  }));
}

async function expectStable(page, before) {
  await afterPaint(page);
  const after = await geometry(page);
  expect(after.length).toBe(before.length);
  const moved = after.flatMap((box, i) =>
    box.some((value, j) => value !== before[i][j]) ? [{ before: before[i], after: box }] : []);
  expect(moved.slice(0, 5), page.url()).toEqual([]);
  expect(await page.evaluate(() => window.layoutShifts), page.url()).toEqual([]);
}

async function checkPageSkeleton(page, url) {
  const release = Promise.withResolvers();
  const hold = async route => { await release.promise; await route.continue(); };
  await page.route(script, hold);
  try {
    if (url === page.url()) await page.reload({ waitUntil: 'commit' });
    else await page.goto(url, { waitUntil: 'commit' });
    await expect(page.locator('footer')).toBeAttached();
    const title = page.locator('main h1');
    await expect(page.locator('html')).toHaveAttribute('aria-busy', 'true');
    await expect(title).toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    await expect(title).not.toHaveCSS('background-image', 'none');
    await afterPaint(page);
    const before = await geometry(page);
    release.resolve();
    await expect(page.locator('html')).not.toHaveAttribute('aria-busy');
    await expect(title).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    await expectStable(page, before);
  } finally {
    release.resolve();
    await page.unroute(script, hold);
  }
}

for (const width of [320, 1440]) {
  for (const theme of ['light', 'dark']) {
    test.describe(width + 'px ' + theme, () => {
      test.use({ viewport: { width, height: width === 320 ? 740 : 900 }, colorScheme: theme });

      test('page skeletons reveal every screen without moving content', async ({ page }) => {
        for (const url of ['/courses', '/courses?provider=Anthropic', '/courses?type=missing',
          '/courses/anthropic-claude-certified-architect-foundations/modules/exam-field-guide',
          '/courses/sql-querying-with-sqlite/modules/select-and-order', course, course + '/exams', course + '/resources', lesson,
          '/guides', '/guides/aws-certified-ai-practitioner/study-plan',
          '/guides/anthropic-claude-certified-architect-professional/december-exam-format-and-pacing',
          '/guides/microsoft-azure-data-fundamentals/practice-questions', '/guides/compare/az-900-vs-dp-900',
          '/exams', '/progress', '/account/login', '/account/register', '/missing-page']) {
          await test.step(url, () => checkPageSkeleton(page, url));
        }
        await page.goto('/account/register');
        await page.getByLabel('Email address').fill('skeleton@example.test');
        await page.getByLabel('Password', { exact: true }).fill('temporary skeleton test');
        await page.getByRole('button', { name: 'Create account' }).click();
        await checkPageSkeleton(page, '/account');

        await page.goto(lesson);
        await page.getByRole('button', { name: 'Start quiz' }).click();
        const quiz = page.url();
        await checkPageSkeleton(page, quiz);
        await page.locator('label.option').first().click();
        await page.getByRole('button', { name: 'Check answer' }).click();
        await expect(page.getByRole('button', { name: 'Next question' })).toBeVisible();
        await checkPageSkeleton(page, page.url());

        await page.goto('/exams');
        await page.getByRole('button', { name: 'Start exam' }).first().click();
        await checkPageSkeleton(page, page.url());
        await page.getByRole('button', { name: 'Review and submit' }).click();
        await checkPageSkeleton(page, page.url());
        await page.getByRole('button', { name: 'Submit exam' }).click();
        await checkPageSkeleton(page, page.url());
        await checkPageSkeleton(page, '/progress');
      });

      test('a cancelled filter submission clears its local skeleton without moving the catalog', async ({ page }) => {
        await page.goto('/courses');
        await page.getByRole('combobox', { name: 'Provider', exact: true }).selectOption('Anthropic');
        const apply = page.getByRole('button', { name: 'Apply filters' });
        await apply.scrollIntoViewIfNeeded();
        await afterPaint(page);
        const before = await geometry(page);
        const release = Promise.withResolvers();
        const reached = Promise.withResolvers();
        await page.route('**/courses?*', async route => {
          const response = await route.fetch();
          reached.resolve();
          await release.promise;
          await route.fulfill({ response });
        });
        try {
          await apply.evaluate(el => {
            const observer = new MutationObserver(() => {
              if (!el.hasAttribute('data-navigating')) return;
              observer.disconnect();
              window.filterWasPending = el.getAttribute('aria-busy') === 'true';
              window.stop();
            });
            observer.observe(el, { attributes: true });
          });
          await apply.click({ noWaitAfter: true });
          await reached.promise;
          await expect.poll(() => page.evaluate(() => window.filterWasPending)).toBe(true);
          await expect(apply).not.toHaveAttribute('aria-busy');
          await expectStable(page, before);
        } finally { release.resolve(); }
        await apply.click();
        await expect(page.getByRole('heading', { name: 'Claude Certified Architect – Professional', exact: true })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'SQL querying with SQLite', exact: true })).toHaveCount(0);
      });

      test('lesson media reserves its final size through success and failure', async ({ page }) => {
        const release = Promise.withResolvers();
        await page.route('**/screenshots/sidebar.png', async route => {
          await release.promise;
          await route.continue();
        });
        await page.route('**/screenshots/new-menu.png', async route => {
          await release.promise;
          await route.abort('failed');
        });
        try {
          await page.goto(course + '/modules/workspace', { waitUntil: 'domcontentloaded' });
          const image = page.getByAltText('Databricks workspace left sidebar');
          const failed = page.getByAltText('The New menu of the Databricks workspace');
          await failed.scrollIntoViewIfNeeded();
          await expect(image).not.toHaveAttribute('data-settled');
          await expect(image).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
          await expect(failed).not.toHaveAttribute('data-settled');
          await afterPaint(page);
          const before = await geometry(page);
          release.resolve();
          await expect(image).toHaveAttribute('data-settled');
          await expect(failed).toHaveAttribute('data-settled');
          expect(await image.evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
          expect(await failed.evaluate(el => el.naturalWidth)).toBe(0);
          await expectStable(page, before);
        } finally {
          release.resolve();
        }
      });
    });
  }
}

test('slow or failed autosave leaves the question and its controls in place', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/exams');
  await page.getByRole('button', { name: 'Start exam' }).first().click();
  const status = page.getByRole('status');
  for (const fail of [true, false]) {
    const release = Promise.withResolvers();
    const hold = async route => {
      await release.promise;
      if (fail) await route.abort('failed');
      else await route.continue();
    };
    await page.route('**/attempts/*', hold);
    try {
      const option = page.locator('label.option').nth(fail ? 0 : 1);
      await option.scrollIntoViewIfNeeded();
      await afterPaint(page);
      const before = await geometry(page);
      await option.click();
      await expect(status).toHaveAttribute('data-saving');
      await expect(status).not.toHaveCSS('background-image', 'none');
      await expectStable(page, before);
      release.resolve();
      await expect(status).toHaveText(fail ? 'Use Save and continue to save your answer.' : 'Answer saved');
      await expect(status).not.toHaveAttribute('data-saving');
      await expectStable(page, before);
    } finally {
      release.resolve();
      await page.unroute('**/attempts/*', hold);
    }
  }
});

test('server-rendered content stays readable when scripts are unavailable', async ({ browser, baseURL, page }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const plain = await context.newPage();
    await plain.goto('/progress');
    await expect(plain.getByRole('heading', { name: 'My progress' })).toBeVisible();
    await expect(plain.locator('main h1')).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
  } finally {
    await context.close();
  }
  await page.route(script, route => route.abort('failed'));
  await page.goto('/progress');
  await expect(page.locator('html')).not.toHaveAttribute('aria-busy');
  await expect(page.locator('main h1')).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
});

test('a slow page link keeps its size and clears on cancelled navigation', async ({ page }) => {
  await page.goto('/progress');
  const link = page.getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Mock exams' });
  const release = Promise.withResolvers();
  await page.route('**/exams', async route => {
    await release.promise;
    await route.continue();
  });
  // Observe the outgoing document itself while Chromium holds the next response.
  const before = await link.boundingBox();
  await link.evaluate(el => {
    const observer = new MutationObserver(() => {
      if (!el.hasAttribute('data-navigating')) return;
      observer.disconnect();
      const { x, y, width, height } = el.getBoundingClientRect();
      window.pendingControlBox = { x, y, width, height };
      window.stop();
    });
    observer.observe(el, { attributes: true });
  });
  try {
    await link.click({ noWaitAfter: true });
    await expect.poll(() => page.evaluate(() => window.pendingControlBox)).toEqual(before);
    await expect(link).not.toHaveAttribute('data-navigating');
    await expect(link).not.toHaveAttribute('aria-busy');
    expect(await link.boundingBox()).toEqual(before);
    await expect(page.getByRole('heading', { name: 'My progress' })).toBeVisible();
  } finally {
    release.resolve();
  }
});

for (const width of [320, 1440]) {
  for (const theme of ['dark', 'light']) {
    test('a delayed quiz check can be retried in place at ' + width + 'px in ' + theme, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 740 : 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(lesson);
      await page.getByRole('button', { name: 'Start quiz' }).click();
      const option = page.locator('label.option').first();
      const check = page.getByRole('button', { name: 'Check answer' });
      await option.click();
      await check.scrollIntoViewIfNeeded();
      const before = await geometry(page);
      const scroll = await page.evaluate(() => scrollY);

      // The server accepts the answer but the browser loses the response.
      const release = Promise.withResolvers();
      const loseResponse = async route => {
        await route.fetch({ maxRedirects: 0 });
        await release.promise;
        await route.abort('failed');
      };
      await page.route('**/attempts/*', loseResponse, { times: 1 });
      try {
        await check.click();
        await expect(check).toHaveAttribute('data-navigating');
        await expectStable(page, before);
      } finally {
        release.resolve();
      }
      await expect(page.getByRole('status')).toContainText('Try again');
      await expect(check).not.toHaveAttribute('data-navigating');
      await expectStable(page, before);
      await check.click();
      await expect(page.getByRole('button', { name: 'Next question' })).toBeVisible();
      await expect(page.locator('#feedback')).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(scroll);
    });
  }
}
