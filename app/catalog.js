import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const readJSON = (path) => JSON.parse(readFileSync(path, 'utf8'));
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const webLink = (value) =>
  URL.canParse(value) && ['http:', 'https:'].includes(new URL(value).protocol);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function loadPreparation(folder, course) {
  const file = join(folder, 'preparation.json');
  if (!existsSync(file)) return undefined;
  const guide = readJSON(file);
  const modules = new Set(course.modules.map(mod => mod.id));
  const hasFields = (row, keys) => keys.every(key => hasText(row?.[key]));
  const validDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date));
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
  if (brief !== undefined) {
    assert(hasFields(brief, ['title', 'summary', 'slug', 'heading', 'intro']) &&
      slug.test(brief.slug) && !['study-plan', 'practice-questions'].includes(brief.slug) && validDate(brief.published) &&
      Array.isArray(brief.facts) && brief.facts.length && brief.facts.every(fact =>
        hasFields(fact, ['question', 'answer', 'sourceLabel']) && webLink(fact.url)) &&
      Array.isArray(brief.steps) && brief.steps.length && brief.steps.every(step =>
        hasFields(step, ['heading', 'body']) && modules.has(step.module)) &&
      hasFields(brief.worked, ['title', 'prompt', 'answer']), 'Invalid exam brief in ' + file);
  }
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
  return new Map(courses.map((course) => [course.id, course]));
}

export { coursePath, modulePath, startPath, entriesFor } from './course-paths.js';
