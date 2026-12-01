import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadCatalog, root } from '../app/catalog.js';
import { guideEntries, guidePage, guidesDirectory, practiceCaseId } from '../app/guides.js';
import { esc } from '../app/ui.js';

const origin = 'https://example.test';

function checkHeadings(html) {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'IDs must be unique within the page');
  for (const [heading] of html.matchAll(/<h[1-6]\b[^>]*>/g)) assert.match(heading, /\sid="[^"]+"/);
}

test('all guide headings are addressable and practice cases lead back to the timed papers', () => {
  const catalog = loadCatalog();
  const entries = guideEntries(catalog);
  const ctx = { theme: 'system', origin, path: '/guides' };
  checkHeadings(guidesDirectory(ctx, entries));
  for (const entry of entries) {
    const html = guidePage({ ...ctx, path: entry.path }, entry, entries);
    checkHeadings(html);
    const course = entry.courses[0];
    const prep = course.preparation;
    if (entry.kind === 'practice') {
      for (const item of prep.cases) {
        const start = html.indexOf('<h2 id="' + practiceCaseId(course, item) + '">');
        assert.ok(start >= 0, item.topic);
        assert.ok(html.slice(start, html.indexOf('</section>', start)).includes(
          'href="/courses/' + course.id + '/exams#study"'), item.topic);
      }
    }
    if (entry.kind === 'brief' && prep.examBrief.leadSources) {
      const brief = prep.examBrief;
      const lead = html.slice(html.indexOf('<p class="lead">'), html.indexOf('<div class="prose">'));
      assert.ok(lead.includes(esc(brief.summary)) && lead.includes(esc(brief.scope)) && lead.includes(brief.reviewed));
      for (const id of brief.leadSources) {
        assert.ok(lead.includes(esc(brief.facts.find(fact => fact.id === id).url)));
        assert.ok(html.includes('<h2 id="' + id + '">'));
      }
    }
  }
});

test('legacy section IDs avoid collisions and explicit IDs survive a heading rewrite', t => {
  const dir = mkdtempSync(join(tmpdir(), 'guide-ids-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const id = 'aws-certified-cloud-practitioner';
  cpSync(join(root, 'courses', id), join(dir, id), { recursive: true });
  const file = join(dir, id, 'preparation.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  delete data.examBrief.leadSources;
  const [a, b, c] = data.cases;
  delete a.id;
  delete b.id;
  b.module = a.module;
  c.id = a.module;
  c.topic = 'Revised editorial heading';
  delete data.examBrief.facts[0].id;
  data.examBrief.facts[1].id = 'fact-1';
  writeFileSync(file, JSON.stringify(data));
  const prep = loadCatalog(dir).get(id).preparation;
  assert.deepEqual(prep.cases.map(item => item.id), [a.module + '-2', a.module + '-3', c.id]);
  assert.equal(prep.examBrief.facts[0].id, 'fact-1-2');
  data.examBrief.facts[0].id = 'fact-1';
  writeFileSync(file, JSON.stringify(data));
  assert.throws(() => loadCatalog(dir), /duplicate guide section ID/);
});
