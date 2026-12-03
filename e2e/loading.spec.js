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

async function checkReadyContent(page, url) {
  const release = Promise.withResolvers();
  const reached = Promise.withResolvers();
  const hold = async route => {
    const response = await route.fetch();
    reached.resolve(response.status());
    await release.promise;
    await route.fulfill({ response });
  };
  await page.route(script, hold);
  try {
    if (url === page.url()) await page.reload({ waitUntil: 'commit' });
    else await page.goto(url, { waitUntil: 'commit' });
    await expect(page.locator('footer')).toBeAttached();
    expect(await reached.promise).toBe(200);
    const title = page.locator('main h1');
    await expect(page.locator('html')).not.toHaveAttribute('aria-busy');
    await expect(title).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    await expect(title).toHaveCSS('background-image', 'none');
    await afterPaint(page);
    const before = await geometry(page);
    release.resolve();
    await page.waitForLoadState('domcontentloaded');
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

      test('server-rendered screens stay readable while the assessment script loads', async ({ page }) => {
        for (const url of ['/courses', '/courses?provider=Anthropic', '/courses?type=missing',
          '/courses/anthropic-claude-certified-architect-foundations/modules/exam-field-guide',
          '/courses/sql-querying-with-sqlite/modules/select-and-order', course, course + '/exams', course + '/resources', lesson,
          '/labs', '/courses?q=DirectQuery', '/guides', '/guides/aws-certified-ai-practitioner/study-plan',
          '/guides/anthropic-claude-certified-architect-professional/december-exam-format-and-pacing',
          '/guides/microsoft-azure-data-fundamentals/practice-questions', '/guides/compare/az-900-vs-dp-900',
          '/editorial', '/exams', '/progress', '/account/login', '/account/register', '/missing-page']) {
          await test.step(url, () => checkReadyContent(page, url));
        }
        await page.goto('/account/register');
        await page.getByLabel('Email address').fill('skeleton@example.test');
        await page.getByLabel('Password', { exact: true }).fill('temporary skeleton test');
        await page.getByRole('button', { name: 'Create account' }).click();
        await checkReadyContent(page, '/account');

        await page.goto(lesson);
        await page.getByRole('button', { name: 'Start quiz' }).click();
        const quiz = page.url();
        await checkReadyContent(page, quiz);
        await page.locator('label.option').first().click();
        await page.getByRole('button', { name: 'Check answer' }).click();
        await expect(page.getByRole('button', { name: 'Next question' })).toBeVisible();
        await checkReadyContent(page, page.url());

        await page.goto('/exams');
        await page.getByRole('button', { name: 'Start exam' }).first().click();
        await checkReadyContent(page, page.url());
        await page.getByRole('button', { name: 'Review and submit' }).click();
        await checkReadyContent(page, page.url());
        await page.getByRole('button', { name: 'Submit exam' }).click();
        await checkReadyContent(page, page.url());
        await checkReadyContent(page, '/progress');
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

      test('a failed page request leaves its source link usable on return', async ({ page }) => {
        await page.goto('/courses');
        const link = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Mock exams' });
        const release = Promise.withResolvers();
        const reached = Promise.withResolvers();
        await page.route('**/exams', async route => {
          const response = await route.fetch();
          reached.resolve(response.status());
          await release.promise;
          await route.fulfill({ status: 503, contentType: 'text/html', body: '<h1>Temporarily unavailable</h1>' });
        }, { times: 1 });
        await link.scrollIntoViewIfNeeded();
        await afterPaint(page);
        const before = await geometry(page);
        const linkBounds = await link.boundingBox();
        const titleColor = await page.locator('main h1').evaluate(el => getComputedStyle(el).color);
        const pending = Promise.withResolvers();
        await page.exposeFunction('reportPendingLink', state => pending.resolve(state));
        // Playwright waits for a new document when querying a frame in transit.
        // Snapshot the outgoing document from within it before releasing the response.
        await link.evaluate(el => {
          const observer = new MutationObserver(() => {
            if (!el.hasAttribute('data-navigating')) return;
            observer.disconnect();
            requestAnimationFrame(() => {
              const { x, y, width, height } = el.getBoundingClientRect();
              window.reportPendingLink({ bounds: { x, y, width, height }, busy: el.getAttribute('aria-busy'),
                titleColor: getComputedStyle(document.querySelector('main h1')).color, shifts: window.layoutShifts });
            });
          });
          observer.observe(el, { attributes: true });
        });
        try {
          await link.click({ noWaitAfter: true });
          expect(await reached.promise).toBe(200);
          expect(await pending.promise).toEqual({ bounds: linkBounds, busy: 'true', titleColor, shifts: [] });
        } finally { release.resolve(); }
        await expect(page.getByRole('heading', { name: 'Temporarily unavailable' })).toBeVisible();
        await page.goBack();
        await expect(link).not.toHaveAttribute('aria-busy');
        await expect(link).not.toHaveAttribute('data-navigating');
        await expectStable(page, before);
        await link.click();
        await expect(page).toHaveURL(/\/exams$/);
      });

      test('a failed or cancelled enhancement script leaves controls usable', async ({ page }) => {
        for (const reason of ['failed', 'aborted']) {
          const release = Promise.withResolvers();
          const hold = async route => { await release.promise; await route.abort(reason); };
          await page.route(script, hold);
          try {
            await page.goto(reason === 'failed' ? lesson : course + '/modules/data-sources', { waitUntil: 'commit' });
            await expect(page.locator('footer')).toBeAttached();
            await expect(page.locator('main h1')).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
            const appearance = page.getByLabel('Appearance');
            await appearance.selectOption(theme);
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
            if (width === 320) {
              const outline = page.getByRole('button', { name: 'Course outline' });
              await outline.click();
              await expect(outline).toHaveAttribute('aria-expanded', 'true');
              await outline.click();
            }
            // Opening the outline was an intentional layout change before the request settles.
            await afterPaint(page);
            await page.evaluate(() => { window.layoutShifts.length = 0; });
            const before = await geometry(page);
            release.resolve();
            await page.waitForLoadState('domcontentloaded');
            await expectStable(page, before);
            await page.getByRole('button', { name: 'Start quiz' }).click();
            await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
          } finally {
            release.resolve();
            await page.unroute(script, hold);
          }
        }
      });

      test('responsive lesson media selects a size without shifting its frame', async ({ page }) => {
        const release = Promise.withResolvers();
        const reached = Promise.withResolvers();
        await page.route('**/screenshots/compute-tabs*.webp', async route => {
          const response = await route.fetch();
          reached.resolve(new URL(response.url()).pathname);
          await release.promise;
          await route.fulfill({ response });
        });
        try {
          await page.goto(course + '/modules/compute', { waitUntil: 'domcontentloaded' });
          const image = page.getByAltText('Tabs of the Compute page');
          await image.scrollIntoViewIfNeeded();
          expect(await reached.promise).toBe(width === 320 ? '/screenshots/compute-tabs-320.webp' : '/screenshots/compute-tabs.webp');
          await expect(page.getByRole('link', { name: 'Tabs of the Compute page' })).toHaveAttribute('href', '/screenshots/compute-tabs.png');
          await expect(image).not.toHaveAttribute('data-settled');
          await afterPaint(page);
          const before = await geometry(page);
          release.resolve();
          await expect(image).toHaveAttribute('data-settled');
          await expectStable(page, before);
        } finally { release.resolve(); }
      });

      test('the exam format illustration reserves space through load, failure and cancellation', async ({ page }) => {
        const path = '/assets/clf-c02-exam-format.png';
        for (const outcome of ['success', 'failed', 'aborted']) {
          const reached = Promise.withResolvers();
          const release = Promise.withResolvers();
          const hold = async route => {
            const response = await route.fetch();
            reached.resolve(response.status());
            await release.promise;
            if (outcome === 'success') await route.fulfill({ response });
            else await route.abort(outcome);
          };
          await page.route('**' + path, hold);
          try {
            await page.goto('/guides/aws-certified-cloud-practitioner/exam-price-and-booking', { waitUntil: 'domcontentloaded' });
            const image = page.locator('figure img[src="' + path + '"]');
            await image.scrollIntoViewIfNeeded();
            expect(await reached.promise).toBe(200);
            await expect(image).not.toHaveAttribute('data-settled');
            await expect(image).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
            await expect(image).toHaveAccessibleName(/.+/);
            await afterPaint(page);
            const before = await geometry(page);
            release.resolve();
            await expect(image).toHaveAttribute('data-settled');
            expect(await image.evaluate(el => el.naturalWidth)).toBe(outcome === 'success' ? 1200 : 0);
            await expectStable(page, before);
          } finally {
            release.resolve();
            await page.unroute('**' + path, hold);
          }
        }
      });

      test('lesson media reserves its final size through success and failure', async ({ page }) => {
        const release = Promise.withResolvers();
        await page.route('**/screenshots/sidebar.webp', async route => {
          await release.promise;
          await route.continue();
        });
        await page.route('**/screenshots/new-menu.webp', async route => {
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
