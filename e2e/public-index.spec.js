import { expect } from '@playwright/test';
import { test } from './fixtures.js';

for (const [course, exam] of [
  ['microsoft-azure-database-administrator-associate', 'DP-300'],
  ['databricks-generative-ai-engineer-associate', 'Databricks Generative AI Engineer Associate'],
  ['microsoft-security-operations-analyst-associate', 'SC-200'],
  ['databricks-data-analyst-associate', 'Databricks Data Analyst Associate'],
  ['microsoft-azure-network-engineer-associate', 'AZ-700'],
  ['databricks-associate-developer-apache-spark', 'Databricks Spark Developer Associate'],
  ['salesforce-agentforce-specialist', 'Salesforce Agentforce Specialist'],
  ['microsoft-copilot-and-agent-administration-fundamentals', 'AB-900'],
  ['microsoft-azure-ai-fundamentals', 'AI-901'],
  ['google-cloud-professional-machine-learning-engineer', 'Google Cloud Professional Machine Learning Engineer'],
  ['microsoft-power-platform-fundamentals', 'PL-900'],
  ['snowflake-snowpro-core', 'COF-C03'],
  ['microsoft-security-compliance-and-identity-fundamentals', 'SC-900'],
  ['servicenow-certified-system-administrator', 'ServiceNow CSA'],
  ['aws-certified-generative-ai-developer-professional', 'AIP-C01'],
  ['google-cloud-generative-ai-leader', 'Google Cloud Generative AI Leader'],
  ['aws-certified-security-specialty', 'SCS-C03'],
  ['google-cloud-digital-leader', 'Google Cloud Digital Leader'],
  ['google-cloud-associate-cloud-engineer', 'Google Cloud Associate Cloud Engineer'],
  ['cisco-ccna', 'CCNA 200-301'],
  ['google-cloud-professional-data-engineer', 'Google Cloud Professional Data Engineer'],
  ['comptia-network-plus', 'N10-009'],
  ['microsoft-power-bi-data-analyst-associate', 'PL-300'],
  ['google-cloud-associate-data-practitioner', 'Google Cloud Associate Data Practitioner'],
  ['microsoft-fabric-analytics-engineer-associate', 'DP-600'],
  ['aws-certified-machine-learning-engineer-associate', 'MLA-C02'],
  ['aws-certified-data-engineer-associate', 'DEA-C01'],
  ['microsoft-fabric-data-engineer-associate', 'DP-700'],
  ['aws-certified-devops-engineer-professional', 'DOP-C02'],
  ['microsoft-azure-solutions-architect-expert', 'AZ-305'],
  ['hashicorp-terraform-associate', 'Terraform 004'],
  ['aws-certified-cloudops-engineer-associate', 'SOA-C03'],
  ['aws-certified-developer-associate', 'DVA-C03'],
  ['microsoft-azure-administrator-associate', 'AZ-104'],
  ['github-foundations', 'GH-900'], ['github-actions', 'GH-200'],
  ['github-advanced-security', 'GH-500'],
  ['github-copilot', 'GH-300'], ['github-administration', 'GH-100'],
]) {
  test(exam + ' exposes its own share image to a signed-out crawler', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, userAgent: 'Twitterbot/1.0' });
    try {
      const page = await context.newPage();
      const courseUrl = baseURL + '/courses/' + course;
      const imageUrl = baseURL + '/assets/' + exam.toLowerCase().replaceAll(' ', '-') + '-social.jpg';
      expect((await page.goto(courseUrl)).status()).toBe(200);
      const meta = selector => page.locator('head meta[' + selector + ']');
      await expect(meta('property="og:url"')).toHaveAttribute('content', courseUrl);
      await expect(meta('property="og:image"')).toHaveAttribute('content', imageUrl);
      await expect(meta('name="twitter:image"')).toHaveAttribute('content', imageUrl);
      await expect(meta('name="twitter:card"')).toHaveAttribute('content', 'summary_large_image');
      const alt = await meta('property="og:image:alt"').getAttribute('content');
      expect(alt).toContain(exam);
      await expect(meta('name="twitter:image:alt"')).toHaveAttribute('content', alt);
      await expect(meta('property="og:image:width"')).toHaveAttribute('content', '1200');
      await expect(meta('property="og:image:height"')).toHaveAttribute('content', '630');
      const image = await page.goto(imageUrl);
      expect(image.status()).toBe(200);
      expect(image.headers()['content-type']).toBe('image/jpeg');
      expect(await page.locator('img').evaluate(img => [img.naturalWidth, img.naturalHeight])).toEqual([1200, 630]);
    } finally {
      await context.close();
    }
  });
}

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
