import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const readJSON = (path) => JSON.parse(readFileSync(path, 'utf8'));
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const validDate = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
const validImage = (image) =>
  hasText(image?.path) && /^\/assets\/[a-z0-9-]+\.(?:png|webp|jpe?g)$/.test(image.path) && hasText(image.alt) &&
  Number.isSafeInteger(image.width) && image.width > 0 && Number.isSafeInteger(image.height) && image.height > 0;
const webLink = (value) =>
  URL.canParse(value) && ['http:', 'https:'].includes(new URL(value).protocol);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// Reserve editorial IDs first so a legacy entry cannot take an existing link.
function assignGuideIds(rows, fallback, file, reserved = []) {
  const taken = new Set(reserved);
  for (const row of rows.filter(row => row.id !== undefined)) {
    assert(typeof row.id === 'string' && slug.test(row.id) && !taken.has(row.id),
      'Invalid or duplicate guide section ID in ' + file + ': ' + row.id);
    taken.add(row.id);
  }
  for (const [index, row] of rows.entries()) {
    if (row.id !== undefined) continue;
    const base = fallback(row, index);
    let id = base;
    for (let n = 2; taken.has(id); n++) id = base + '-' + n;
    row.id = id;
    taken.add(id);
  }
}

function loadPreparation(folder, course) {
  const file = join(folder, 'preparation.json');
  if (!existsSync(file)) return undefined;
  const guide = readJSON(file);
  const modules = new Set(course.modules.map(mod => mod.id));
  const hasFields = (row, keys) => keys.every(key => hasText(row?.[key]));
  assert(course.type === 'Certification prep' && course.exams.length &&
    hasFields(guide, ['label', 'summary', 'introduction', 'startingPoint', 'schedule', 'resources', 'review', 'practiceIntro']) &&
    validDate(guide.published) &&
    Array.isArray(guide.steps) && guide.steps.length && guide.steps.every(step =>
      hasFields(step, ['title', 'body']) && modules.has(step.module)) &&
    Array.isArray(guide.cases) && guide.cases.length && guide.cases.every(item =>
      hasFields(item, ['topic', 'question', 'reason', 'variant']) && modules.has(item.module) &&
      Array.isArray(item.options) && item.options.length >= 2 && item.options.every(hasText) &&
      new Set(item.options).size === item.options.length &&
      Number.isInteger(item.answer) && item.answer >= 0 && item.answer < item.options.length),
    'Invalid certification guide in ' + file);
  const brief = guide.examBrief;
  assignGuideIds(guide.steps, step => step.module, file);
  assignGuideIds(guide.cases, item => item.module, file);
  for (const item of guide.cases) {
    if (item.lessonSection === undefined) continue;
    const lesson = course.modules.find(mod => mod.id === item.module);
    const anchor = item.lessonSection;
    assert(anchor && hasText(anchor.label) && slug.test(anchor.id) &&
      new RegExp(`\\bid=(["'])${anchor.id}\\1`).test(lesson.body), 'Unknown worked example lesson section in ' + file);
  }
  if (brief !== undefined) {
    assert(hasFields(brief, ['title', 'summary', 'slug', 'heading', 'intro']) &&
      slug.test(brief.slug) && !['study-plan', 'practice-questions'].includes(brief.slug) && validDate(brief.published) &&
      Array.isArray(brief.facts) && brief.facts.length && brief.facts.every(fact =>
        hasFields(fact, ['question', 'answer', 'sourceLabel']) && webLink(fact.url)) &&
      Array.isArray(brief.steps) && brief.steps.length && brief.steps.every(step =>
        hasFields(step, ['heading', 'body']) && modules.has(step.module)) &&
      hasFields(brief.worked, ['title', 'prompt', 'answer']), 'Invalid exam brief in ' + file);
    assignGuideIds(brief.steps, step => step.module, file);
    const reserved = ['main', 'guide-title', 'related-guides', 'course-sources', 'study-exercise',
      'worked-example', 'edition-change', ...brief.steps.map(step => 'step-' + step.id)];
    assignGuideIds(brief.facts, (_, i) => 'fact-' + (i + 1), file, reserved);
    if (brief.leadSources !== undefined) {
      assert(Array.isArray(brief.leadSources) && brief.leadSources.length &&
        brief.leadSources.every(id => brief.facts.some(fact => fact.id === id)) &&
        hasText(brief.scope) && validDate(brief.reviewed), 'Invalid exam brief lead sources in ' + file);
    }
    if (brief.revision !== undefined) {
      const revision = brief.revision;
      assert(validDate(revision?.modified) && revision.modified >= brief.published && validDate(revision.effective) &&
        hasText(revision.summary) && brief.facts.some(fact => fact.id === revision.sourceFact),
        'Invalid exam brief revision in ' + file);
    }
    if (brief.image !== undefined) {
      assert(validImage(brief.image) && hasText(brief.image.caption), 'Invalid exam brief illustration in ' + file);
    }
  }
  if (guide.editionGuide !== undefined) assert(hasText(guide.editionGuide?.label) &&
    (guide.editionGuide.paperNote === undefined || hasText(guide.editionGuide.paperNote)) &&
    brief?.facts.some(fact => fact.id === guide.editionGuide.target), 'Unknown edition guide section in ' + file);
  return guide;
}

function loadCourse(folder, directoryName) {
  const course = readJSON(join(folder, 'course.json'));
  assert(course.id === directoryName && slug.test(course.id), 'Course ID must match its directory');
  assert(
    ['title', 'shortTitle', 'provider', 'level', 'version', 'description'].every((key) =>
      hasText(course[key]),
    ) &&
      /^\d{4}-\d{2}-\d{2}$/.test(course.reviewed) &&
      Number.isFinite(Date.parse(course.reviewed)) &&
      Array.isArray(course.modules) &&
      course.modules.length &&
      course.domains &&
      Object.entries(course.domains).length &&
      Object.entries(course.domains).every(([key, label]) => slug.test(key) && hasText(label)) &&
      Array.isArray(course.sources) &&
      course.sources.length &&
      course.sources.every((source) => hasText(source.title) && webLink(source.url)),
    'Course metadata missing in ' + folder,
  );
  course.type ??= 'Certification prep';
  if (course.catalogOrder !== undefined) assert(
    Number.isSafeInteger(course.catalogOrder) && course.catalogOrder > 0,
    'Invalid catalog order in ' + folder,
  );
  if (course.socialImage !== undefined) assert(validImage(course.socialImage), 'Invalid course social image in ' + folder);
  assert(hasText(course.type), 'Invalid course type in ' + folder);
  const stems = new Set();
  function activities(entries, kind) {
    const ids = new Set();
    return entries.map((entry, index) => {
      assert(
        hasText(entry.id) &&
          slug.test(entry.id) &&
          !ids.has(entry.id) &&
          hasText(entry.title) &&
          hasText(entry.description),
        'Invalid activity in ' + folder,
      );
      ids.add(entry.id);
      const prefix = join(folder, kind, entry.id);
      const questions = readJSON(prefix + '.json');
      assert(Array.isArray(questions) && questions.length > 0, 'Empty assessment at ' + prefix);
      for (const item of questions) {
        const key = typeof item.q === 'string' && item.q.trim().toLowerCase();
        const answers = [item.a].flat();
        assert(
          key &&
            !stems.has(key) &&
            hasText(item.e) &&
            (item.unscored === undefined || (kind === 'exams' && typeof item.unscored === 'boolean')) &&
            Array.isArray(item.o) &&
            item.o.length >= 2 &&
            item.o.every((option) => typeof option === 'string' && option.trim()) &&
            new Set(item.o).size === item.o.length &&
            answers.length > 0 &&
            (!Array.isArray(item.a) || (answers.length >= 2 && answers.length < item.o.length)) &&
            new Set(answers).size === answers.length &&
            answers.every(index => Number.isInteger(index) && index >= 0 && index < item.o.length) &&
            Object.hasOwn(course.domains, item.domain ?? entry.domain),
          'Invalid or repeated question at ' + prefix + ': ' + key,
        );
        stems.add(key);
      }
      if (kind === 'modules') {
        assert(
          Object.hasOwn(course.domains, entry.domain) &&
            hasText(entry.group) &&
            (entry.modified === undefined || validDate(entry.modified)) &&
            (!entry.videoUrl || webLink(entry.videoUrl)),
          'Invalid module metadata at ' + prefix,
        );
        const body = readFileSync(prefix + '.html', 'utf8');
        assert(hasText(body), 'Empty lesson at ' + prefix);
        const references = [...body.matchAll(/<a\b[^>]*?\shref=(["'])(https?:\/\/[^"']+)\1/gi)]
          .map(match => match[2].replaceAll('&amp;', '&'));
        const citations = [...new Set([course.sources[0].url, course.sources.find(s => s.official)?.url,
          entry.videoUrl, ...references].filter(Boolean))];
        return { ...entry, index, questions, body, citations };
      }
      assert(
        questions.some(q => !q.unscored) && Number.isInteger(entry.minutes) && entry.minutes > 0,
        'Exam must have a scored question and a positive time limit at ' + prefix,
      );
      return { ...entry, index, questions };
    });
  }
  course.modules = activities(course.modules, 'modules');
  course.exams = activities(course.exams ?? [], 'exams');
  if (course.transcriptReview !== undefined) {
    const review = course.transcriptReview;
    assert(review && hasText(review.edition) && slug.test(review.anchor) &&
      course.sources.some(source => source.official) &&
      course.sources.some(source => source.url === review.recording) &&
      /^https:\/\/www\.youtube\.com\/(?:watch\?v=[\w-]{11}|playlist\?list=PL[\w-]+)$/.test(review.recording) &&
      course.modules[0].body.includes('id="' + review.anchor + '"'),
      'Invalid certification transcript review in ' + folder);
  }
  course.quizCount = course.modules.reduce((total, entry) => total + entry.questions.length, 0);
  course.preparation = loadPreparation(folder, course);
  return course;
}

export function loadCatalog(directory = join(root, 'courses')) {
  const folders = readdirSync(directory, { withFileTypes: true }).filter((entry) =>
    entry.isDirectory(),
  );
  const courses = folders.map((entry) => loadCourse(join(directory, entry.name), entry.name));
  assert(courses.length > 0, 'Add at least one course to ' + directory);
  courses.sort((a, b) => (a.catalogOrder ?? 0) - (b.catalogOrder ?? 0));
  return new Map(courses.map((course) => [course.id, course]));
}

export { coursePath, modulePath, startPath, entriesFor } from './course-paths.js';
