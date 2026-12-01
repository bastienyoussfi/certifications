import { once } from 'node:events';
import { test as base, expect } from '@playwright/test';
import { createApp } from '../app/http.js';

const course = '/courses/microsoft-azure-data-fundamentals';
const source = '/guides/microsoft-azure-data-fundamentals/study-plan';
const sample = '/guides/microsoft-azure-data-fundamentals/practice-questions';
const lesson = course + '/modules/relational-design';

const test = base.extend({
  measuredSite: async ({}, use) => {
    const points = [];
    const telemetryHeaders = [];
    const server = createApp({ database: ':memory:', recordMetric: point => points.push(point) });
    server.prependListener('request', req => {
      if (req.url === '/learning-metrics') telemetryHeaders.push(req.headers);
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      await use({ origin: 'http://127.0.0.1:' + server.address().port, points, telemetryHeaders });
    } finally {
      const closed = server[Symbol.asyncDispose]();
      server.closeAllConnections();
      await closed;
    }
  },
});

test('public study journey sends only aggregate labels and preserves native study actions', async ({ page, measuredSite }) => {
  const { origin, points, telemetryHeaders } = measuredSite;
  const payloads = [];
  page.on('request', req => { if (req.url() === origin + '/learning-metrics') payloads.push(req.postData()); });
  await page.goto(origin + source + '?q=private');
  await expect.poll(() => points).toContainEqual({ event: 'entrance', source, target: source });
  await page.locator(`a[href="${sample}"]`).first().click();
  await expect.poll(() => points).toContainEqual({ event: 'sample_click', source, target: sample });
  await page.locator(`a[href^="${lesson}"]`).first().click();
  await page.clock.install();
  await page.reload();
  await page.clock.fastForward('00:11');
  await expect.poll(() => points).toContainEqual({ event: 'qualified_lesson_open', source, target: lesson });
  await page.getByRole('button', { name: 'Mark module complete' }).click();
  await expect.poll(() => points).toContainEqual({ event: 'first_lesson_complete', source, target: lesson });
  await page.locator(`a[href="${course}"]`).first().click();
  await page.getByRole('link', { name: 'View mock exams' }).click();
  await page.getByRole('button', { name: 'Start exam' }).first().click();
  await expect(page).toHaveURL(/\/attempts\/[a-f0-9]+$/);
  await expect.poll(() => points).toContainEqual({ event: 'mock_start', source, target: course + '/exams' });
  expect(points.map(point => point.event).sort()).toEqual(['entrance', 'first_lesson_complete', 'mock_start', 'qualified_lesson_open', 'sample_click']);
  await page.close();
  expect(telemetryHeaders).toHaveLength(3);
  for (const headers of telemetryHeaders) {
    expect(headers.cookie ?? '').toBe('');
    expect(headers.referer ?? '').toBe('');
  }
  expect(payloads.join(' ')).not.toContain('private');
});

test('blocked storage, client privacy preferences and a failed metric script leave study forms usable', async ({ browser, measuredSite }) => {
  const { origin, points } = measuredSite;
  for (const mode of ['storage', 'gpc', 'dnt', 'failed-script', 'no-script']) {
    const context = await browser.newContext({ javaScriptEnabled: mode !== 'no-script' });
    const page = await context.newPage();
    await page.addInitScript(mode => {
      if (mode === 'storage') Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('Storage disabled'); } });
      if (mode === 'gpc') Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
      if (mode === 'dnt') Object.defineProperty(navigator, 'doNotTrack', { value: '1' });
    }, mode);
    if (mode === 'failed-script') await page.route('**/assets/learning-metrics.js', route => route.abort());
    await page.goto(origin + course + '/exams');
    await page.getByRole('button', { name: 'Start exam' }).first().click();
    await expect(page).toHaveURL(/\/attempts\/[a-f0-9]+$/);
    await context.close();
  }
  expect(points).toEqual([]);
});

test('educator attribution keeps only an approved origin label for lesson engagement', async ({ browser, measuredSite }) => {
  const { origin, points } = measuredSite;
  for (const [host, referral] of [['microsoftlearning.github.io', 'microsoftlearning_pages'], ['swcarpentry.github.io', 'software_carpentry_pages'], ['example.org', undefined]]) {
    const page = await browser.newPage();
    await page.clock.install();
    await page.goto(origin + lesson, { referer: 'https://' + host + '/private-path?secret=x' });
    await page.clock.fastForward('00:11');
    const expected = { event: 'qualified_lesson_open', source: lesson, target: lesson };
    if (referral) expected.referral = referral;
    await expect.poll(() => points).toContainEqual(expected);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('private-path');
    await page.close();
  }
  expect(JSON.stringify(points)).not.toContain('http');
});
