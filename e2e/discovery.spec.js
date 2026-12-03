import { expect } from '@playwright/test';
import { test } from './fixtures.js';
import { loadCatalog } from '../app/catalog.js';

const catalog = loadCatalog();
const base = '/courses/';
const sqlLab = base + 'microsoft-azure-data-fundamentals/modules/relational-design#local-lab';
const vlanLab = base + 'cisco-ccna/modules/verify-trunks#local-lab';

test.use({ javaScriptEnabled: false });
test('catalog searches lead directly to a relevant lesson or exercise', async ({ page }) => {
  const cases = [
    ['join fan-out', sqlLab],
    ['PL-300 DirectQuery', base + 'microsoft-power-bi-data-analyst-associate/modules/connect-to-source'],
  ];
  if (catalog.has('cisco-ccna')) cases.push(['VLAN trunk', vlanLab]);
  for (const [query, url] of cases) {
    await page.goto('/courses');
    await page.getByLabel('Search courses, lessons and labs').fill(query);
    await page.getByRole('button', { name: 'Apply filters' }).click();
    const first = page.locator('.discovery-links a').first();
    await expect(first).toHaveAttribute('href', url);
    await first.click();
    expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe(url);
    if (url.includes('#')) await expect(page.locator(':target')).toBeVisible();
  }
});

test('the lab directory and networking comparison link to working exercises', async ({ page }) => {
  await page.goto('/courses');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Labs' }).click();
  await expect(page.locator('h1')).toHaveText('Hands-on certification labs');
  await expect(page.locator('a[href="' + sqlLab + '"]')).toHaveCount(1);
  if (!catalog.has('comptia-network-plus') || !catalog.has('cisco-ccna')) return;
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Guides' }).click();
  await page.getByRole('link', { name: /^Network\+ vs CCNA/ }).click();
  for (const path of [vlanLab, base + 'comptia-network-plus/modules/allocate-ipv4-subnets#local-lab']) {
    await expect(page.locator('article a[href="' + path + '"]')).toHaveCount(1);
  }
});

test('sitemap modification dates agree with visible edition changes and lesson metadata', async ({ request }) => {
  const guide = '/guides/anthropic-claude-certified-architect-professional/december-exam-format-and-pacing';
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const body = await (await request.get(guide)).text();
  const article = [...body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
    .map(match => JSON.parse(match[1])).find(s => s['@type'] === 'Article');
  expect(body).toContain('id="edition-change"');
  expect(body).toContain('datetime="2026-12-07"');
  expect(body).toContain('Updated <time datetime="' + article.dateModified + '"');
  expect(sitemap).toContain(guide + '</loc><lastmod>' + article.dateModified + '</lastmod>');
  expect(sitemap).toContain('/labs</loc>');
});
