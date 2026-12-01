import { expect } from '@playwright/test';
import { test } from './fixtures.js';

test('sitemap pages have unique metadata, self-canonicals and working cross-page fragments', async ({ request, page, baseURL }) => {
  const sitemap = await request.get(baseURL + '/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const urls = await page.evaluate(xml => [...new DOMParser().parseFromString(xml, 'application/xml')
    .querySelectorAll('loc')].map(node => node.textContent), await sitemap.text());
  expect(new Set(urls).size).toBe(urls.length);
  expect(urls).toContain(baseURL + '/editorial');

  const pages = new Map();
  for (const url of urls) {
    expect(new URL(url).origin).toBe(baseURL);
    const response = await request.get(url, { maxRedirects: 0 });
    expect(response.status(), url).toBe(200);
    const fields = await page.evaluate(html => {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const all = selector => [...doc.querySelectorAll(selector)];
      return {
        canonicals: all('link[rel~=canonical]').map(link => link.getAttribute('href')),
        title: doc.title,
        headings: all('h1').map(el => el.textContent.trim()),
        description: doc.querySelector('meta[name=description]')?.content,
        robots: doc.querySelector('meta[name=robots]')?.content || '',
        ids: all('[id]').map(el => el.id),
        hrefs: all('a[href*="#"]').map(link => link.getAttribute('href')),
      };
    }, await response.text());
    expect(fields.canonicals, url).toEqual([url]);
    expect(fields.robots, url).not.toMatch(/noindex/i);
    expect(fields.headings, url).toHaveLength(1);
    expect(new Set(fields.ids).size, url).toBe(fields.ids.length);
    pages.set(url, fields);
  }
  for (const select of [p => p.title, p => p.headings[0], p => p.description]) {
    const values = [...pages.values()].map(select);
    expect(values.every(Boolean)).toBe(true);
    expect(new Set(values).size).toBe(values.length);
  }
  for (const [source, { hrefs }] of pages) {
    for (const href of hrefs) {
      const target = new URL(href, source);
      if (target.origin !== baseURL || !target.hash) continue;
      const destination = pages.get(target.origin + target.pathname);
      expect(destination?.ids, source + ' links to ' + href).toContain(decodeURIComponent(target.hash.slice(1)));
    }
  }
});
