import { modulePath } from './course-paths.js';
import { crumbs, esc, layout } from './ui.js';

const byCourse = new WeakMap();
const normalize = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#x27': "'" };
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&(amp|lt|gt|quot|apos|#39|#x27);/g, (_, key) => entities[key]).replace(/\s+/g, ' ').trim();

function entriesForCourse(course) {
  if (byCourse.has(course)) return byCourse.get(course);
  const label = course.preparation?.label ?? course.shortTitle;
  const entries = [];
  for (const lesson of course.modules) {
    const path = modulePath(course, lesson);
    const topics = [];
    for (const match of lesson.body.matchAll(/<(h[2-4]|dt)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
      const title = plain(match[3]);
      topics.push(title);
      const anchor = match[2].match(/\bid=["'](local-lab|python-lab)["']/)?.[1];
      if (anchor) entries.push({ course, label, title, path: path + '#' + anchor, lab: true,
        keywords: normalize(title + ' ' + lesson.title + ' ' + lesson.description), name: normalize(title), lessonName: normalize(lesson.title) });
    }
    entries.push({ course, label, title: lesson.title, path, lab: false, name: normalize(lesson.title),
      keywords: normalize([lesson.title, lesson.description, course.domains[lesson.domain], ...topics].join(' ')) });
  }
  byCourse.set(course, entries);
  return entries;
}

export function searchLessons(courses, query) {
  const phrase = normalize(query);
  if (!phrase) return [];
  const words = phrase.split(' ');
  const results = [];
  for (const course of courses) {
    const courseName = normalize([course.title, course.preparation?.label, course.provider].join(' '));
    for (const item of entriesForCourse(course)) {
      if (!words.every(word => item.keywords.includes(word) || courseName.includes(word)) ||
          !words.some(word => item.keywords.includes(word))) continue;
      const score = (item.name.includes(phrase) || item.lessonName?.includes(phrase) ? 10 : 0) +
        words.filter(word => item.name.includes(word)).length * 2 + Number(item.lab);
      results.push({ ...item, score });
    }
  }
  return results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}

export function resultLinks(items) {
  return '<ul class="discovery-links">' + items.map(item =>
    '<li><a href="' + esc(item.path) + '">' + esc(item.title) + '</a><small>' +
    esc(item.label) + ' · ' + (item.lab ? 'Lab' : 'Lesson') + '</small></li>').join('') + '</ul>';
}

export function labsPage(ctx, catalog) {
  const labs = [...catalog.values()].flatMap(course => entriesForCourse(course).filter(item => item.lab));
  const providers = [...Map.groupBy(labs, item => item.course.provider)].sort(([a], [b]) => a.localeCompare(b));
  const title = 'Hands-on certification labs';
  const description = 'Find a practical exercise by certification provider, then jump straight to its instructions, sample data and worked result.';
  const breadcrumbs = [['Course library', '/courses'], [title]];
  return layout(ctx, {
    title, description, active: 'labs', publicPage: true, breadcrumbs,
    schema: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description, url: ctx.origin + '/labs',
      mainEntity: { '@type': 'ItemList', numberOfItems: labs.length,
        itemListElement: providers.flatMap(([, items]) => items).map((item, index) => ({
          '@type': 'ListItem', position: index + 1, name: item.title, url: ctx.origin + item.path,
        })) } },
    content: '<div class="inner directory">' + crumbs(breadcrumbs) +
      '<header class="page-intro"><h1>' + title + '</h1><p class="lead">' + esc(description) + '</p></header>' +
      '<div class="prose">' + (labs.length ? '<nav aria-label="Lab providers">' + providers.map(([provider]) =>
        '<a href="#' + normalize(provider).replaceAll(' ', '-') + '">' + esc(provider) + '</a>').join(' · ') + '</nav>' :
        '<p>There are no labs in this catalog yet.</p>') +
      providers.map(([provider, items]) => '<section><h2 id="' + normalize(provider).replaceAll(' ', '-') + '">' +
        esc(provider) + ' labs</h2>' + resultLinks(items) + '</section>').join('') + '</div></div>',
  });
}
