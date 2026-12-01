import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog, coursePath, modulePath } from '../app/catalog.js';
import { coursePage, lessonPage, library } from '../app/courses.js';
import { examBriefPath, guideEntries, guidePage, practiceCaseId, practicePath } from '../app/guides.js';
import { esc } from '../app/ui.js';

const catalog = loadCatalog();
const entries = guideEntries(catalog);
const progress = { completions: [], attempts: [] };
const context = path => ({ path, origin: 'https://study.example', session: { csrf: 'guest' }, theme: 'system' });

function workedExamples(html, course) {
  return [...html.matchAll(/<a href="([^"]+)"[^>]*>Worked example ·/g)]
    .map(match => new URL(match[1], 'https://study.example'))
    .filter(url => url.pathname === practicePath(course));
}

test('each practice exam page describes its papers and connects them to published answers', () => {
  const allExams = library(context('/exams'), catalog, progress, true, new URLSearchParams());
  const headings = new Set();
  for (const course of catalog.values()) {
    if (!course.preparation) continue;
    const path = coursePath(course) + '/exams';
    const html = coursePage(context(path), course, progress, 'exams');
    const heading = html.match(/<h1>([^<]+)<\/h1>/)[1];
    assert.equal(heading, course.preparation.label + ' practice exams');
    assert.ok(!headings.has(heading));
    headings.add(heading);
    const lead = html.match(/<p class="hero-copy">([^<]+)<\/p>/)[1];
    assert.match(lead, /as a guest/);
    for (const exam of course.exams) {
      const unscored = exam.questions.filter(q => q.unscored).length;
      const scoring = (exam.questions.length - unscored) + ' scored' + (unscored ? `, ${unscored} unscored` : '');
      for (const selector of [html, allExams]) {
        const card = [...selector.matchAll(/<article class="exam-card">([\s\S]*?)<\/article>/g)]
          .find(match => match[1].includes('<h3>' + esc(exam.title) + '</h3>'));
        assert.ok(card, exam.title);
        for (const value of [exam.questions.length + ' questions', exam.minutes + ' minutes', scoring])
          assert.ok(card[1].includes(value + '</span>'), exam.title + ' · ' + value);
      }
    }
    const entry = entries.find(item => item.path === practicePath(course));
    const guide = guidePage(context(entry.path), entry, entries);
    const examples = workedExamples(html, course);
    assert.equal(examples.length, course.exams.length);
    for (const example of examples) assert.ok(guide.includes(`id="${example.hash.slice(1)}"`));
    for (const item of course.preparation.cases) {
      const mod = course.modules.find(module => module.id === item.module);
      const lesson = lessonPage(context(modulePath(course, mod)), course, mod, progress);
      const target = practiceCaseId(course, item);
      assert.ok(workedExamples(lesson, course).some(url => url.hash === '#' + target));
      assert.ok(guide.includes(`id="${target}"`));
    }
    if (course.preparation.examBrief) {
      const orientation = course.modules[0];
      const lesson = lessonPage(context(modulePath(course, orientation)), course, orientation, progress);
      const target = course.preparation.examBrief.facts[0].id;
      assert.ok(lesson.includes(`href="${examBriefPath(course)}#${target}"`));
    }
    const paperNote = course.preparation.editionGuide?.paperNote;
    if (course.preparation.label === 'CCAR-P') assert.match(paperNote, /December 7, 2026/);
    if (paperNote) {
      assert.ok(html.includes(paperNote));
      assert.ok(allExams.includes(paperNote));
    }
  }
});

test('unequal paper formats keep their own time limits and scoring totals', () => {
  const course = structuredClone(catalog.get('aws-certified-cloud-practitioner'));
  course.exams[1].minutes = 5;
  course.exams[1].questions = [course.exams[1].questions.find(q => !q.unscored)];
  const html = coursePage(context(coursePath(course) + '/exams'), course, progress, 'exams');
  assert.match(html, /Compare the timing and scoring for each paper below/);
  const cards = [...html.matchAll(/<article class="exam-card">([\s\S]*?)<\/article>/g)].map(match => match[1]);
  for (const [i, values] of [['65 questions', '90 minutes', '50 scored, 15 unscored'], ['1 question', '5 minutes', '1 scored']].entries())
    for (const value of values) assert.ok(cards[i].includes(value + '</span>'), value);
});
