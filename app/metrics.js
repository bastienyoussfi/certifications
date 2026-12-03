import { coursePath, modulePath } from './course-paths.js';
import { guideEntries, guideRoot } from './guides.js';

// One immutable catalog determines every path that may enter the aggregate dataset.
const inventories = new WeakMap();
const educatorReferrals = new Set(['microsoftlearning_pages', 'software_carpentry_pages']);
function metricPages(catalog) {
  if (inventories.has(catalog)) return inventories.get(catalog);
  const pages = new Map([['/courses', 'directory'], ['/exams', 'directory'], ['/labs', 'directory']]);
  const guides = guideEntries(catalog);
  if (guides.length) pages.set(guideRoot, 'directory');
  for (const guide of guides) pages.set(guide.path, guide.kind === 'practice' ? 'sample' : 'guide');
  for (const course of catalog.values()) {
    const path = coursePath(course);
    pages.set(path, 'course');
    pages.set(path + '/resources', 'resources');
    if (course.exams.length) pages.set(path + '/exams', 'exams');
    for (const lesson of course.modules) pages.set(modulePath(course, lesson), 'lesson');
  }
  inventories.set(catalog, pages);
  return pages;
}

export function learningMetrics(catalog, sink, headers) {
  if (typeof sink !== 'function' || headers.get('DNT') === '1' || headers.get('Sec-GPC') === '1') return;
  const pages = metricPages(catalog);
  function record(event, source, target, referral) {
    if (!pages.has(source) || !pages.has(target) || (referral && !educatorReferrals.has(referral))) return;
    const point = { event, source, target };
    if (referral) point.referral = referral;
    try {
      // An optional measurement sink can fail independently of the learner action.
      Promise.resolve(sink(point)).catch(() => {});
    } catch { /* Measurement must not interrupt a study session. */ }
  }
  return {
    page: path => pages.get(path),
    interaction(fields) {
      const event = fields.get('event');
      const source = fields.get('source');
      const target = fields.get('target');
      const referral = fields.get('referral');
      if (fields.size !== (referral === null ? 3 : 4)) return;
      if ((event === 'entrance' && source === target) ||
          (event === 'sample_click' && pages.get(target) === 'sample') ||
          (event === 'qualified_lesson_open' && pages.get(target) === 'lesson')) record(event, source, target, referral);
    },
    // Only the two committed learning-store operations can emit conversions.
    conversion(event, fields, target) {
      const source = fields.get('learning_source');
      const referral = fields.get('learning_referral');
      if (pages.has(source)) return () => record(event, source, target, referral);
    },
  };
}
