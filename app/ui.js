import { loadingBootstrap } from './loading.js';
import { coursePath } from './course-paths.js';

export const brand = 'Let’s Get Certified';
export const editorialPath = '/editorial';
export const publisher = origin => ({
  '@type': 'Organization', '@id': origin + editorialPath + '#publisher',
  name: brand, url: origin + editorialPath,
});
export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
export const number = (value) => String(value).padStart(2, '0');
export const percent = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
const shapes = {
  layers: '<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5"/>',
  book: '<path d="M3 5c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2V5Zm9 2v14"/>',
  pages:
    '<rect x="6" y="3" width="14" height="17" rx="2"/><path d="M3 7v12a4 4 0 0 0 4 4M10 8h6m-6 4h6"/>',
  quiz: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 12 3 3 5-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chart: '<path d="M4 20h16M6 16v-4m5 4V8m5 8V4"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  flag: '<path d="M5 21V3c5-3 9 4 14 0v10c-5 4-9-3-14 0"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5 5-3Z"/>',
  external: '<path d="M14 3h7v7m0-7L10 14m0-9H4v15h15v-6"/>',
  link: '<path d="m10 14 4-4m-7 3-2 2a3 3 0 0 0 5 5l4-4m-4-8 4-4a3.5 3.5 0 0 1 5 5l-2 2"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-8 16-8 16 0"/>',
  play: '<path d="m8 4 12 8-12 8V4Z"/>',
  appearance:
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
};
export const icon = (id, size = 18) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${shapes[id]}</svg>`;
export const brandmark = () =>
  `<a class="brand" href="/" aria-label="${brand} home"><img src="/assets/mark.svg" width="32" height="32" alt="">${brand}</a>`;
export const hidden = (name, value) =>
  `<input type="hidden" name="${esc(name)}" value="${esc(value)}">`;
export const form = (action, ctx, content, cls = '') =>
  `<form class="${cls}" action="${esc(action)}" method="post">${hidden('csrf', ctx.session.csrf)}${content}</form>`;
export const button = (label, url, style = 'primary', glyph = '') =>
  `<a class="button ${style}" href="${esc(url)}">${esc(label)}${glyph ? icon(glyph, 16) : ''}</a>`;
export const submitButton = (label, style = 'primary', glyph = '') =>
  `<button class="button ${style}" type="submit">${esc(label)}${glyph ? icon(glyph, 16) : ''}</button>`;
export const jsonLd = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');
export const day = (timestamp) =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(timestamp),
  );
export const attemptPath = (id) => '/attempts/' + id;
export const authPath = (mode, next = '/progress') =>
  '/account/' + mode + '?next=' + encodeURIComponent(next);
export function crumbs(items) {
  return `<nav class="crumbs" aria-label="Breadcrumb">${items.map(([label, url]) => (url ? `<a href="${esc(url)}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`)).join(icon('chevron', 12))}</nav>`;
}
export const eyebrow = (label, glyph = '') =>
  `<div class="eyebrow">${glyph ? icon(glyph, 15) : ''}${esc(label)}</div>`;
export function layout(
  ctx,
  { title, description, content, publicPage = false, schema, breadcrumbs, image, active = '' },
) {
  const canonical = ctx.origin + ctx.path;
  const imageUrl = publicPage && image ? esc(ctx.origin + image.path) : '';
  const organization = publisher(ctx.origin);
  const structured = [];
  if (schema) structured.push(schema['@type'] === 'ItemList' ? schema : { ...schema, publisher: organization });
  if (ctx.path === '/courses' && publicPage) {
    structured.push({ '@context': 'https://schema.org', '@type': 'WebSite',
      '@id': ctx.origin + '/#website', name: brand, url: ctx.origin + '/', inLanguage: 'en', publisher: organization });
  }
  if (breadcrumbs) {
    structured.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map(([name, path], i) => ({
        '@type': 'ListItem', position: i + 1, name, item: ctx.origin + (path ?? ctx.path),
      })) });
  }
  const next = ctx.path.startsWith('/account/') ? '/progress' : ctx.path;
  const links = [
    ['Course library', '/courses', 'library'],
    ...(ctx.hasGuides ? [['Guides', '/guides', 'guides']] : []),
    ['Labs', '/labs', 'labs'],
    ['Mock exams', '/exams', 'exams'],
    ['My progress', '/progress', 'progress'],
  ];
  const nav = (current) =>
    links
      .map(
        ([name, path, key]) =>
          `<a href="${path}" ${current === key ? 'aria-current="true"' : ''}>${name}</a>`,
      )
      .join('');
  const appearance = `<label class="theme-picker" title="Appearance">${icon('appearance', 18)}<select name="theme" aria-label="Appearance">${[
    ['system', 'Use device theme'],
    ['light', 'Light theme'],
    ['dark', 'Dark theme'],
  ]
    .map(
      ([value, label]) =>
        `<option value="${value}" ${ctx.theme === value ? 'selected' : ''}>${label}</option>`,
    )
    .join('')}</select></label>`;
  return `<!doctype html><html lang="en" data-theme="${ctx.theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="${ctx.theme === 'system' ? 'light dark' : ctx.theme}">
  <title>${esc(title)} · ${brand}</title><meta name="description" content="${esc(description)}">
  ${publicPage ? `<link rel="canonical" href="${esc(canonical)}"><meta property="og:type" content="${schema?.['@type'] === 'Article' ? 'article' : 'website'}"><meta property="og:site_name" content="${brand}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(canonical)}">` : '<meta name="robots" content="noindex,nofollow">'}
  ${imageUrl ? `<meta property="og:image" content="${imageUrl}"><meta property="og:image:alt" content="${esc(image.alt)}"><meta property="og:image:width" content="${esc(image.width)}"><meta property="og:image:height" content="${esc(image.height)}">
  <meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${imageUrl}"><meta name="twitter:image:alt" content="${esc(image.alt)}">` : ''}
  ${structured.map(item => `<script type="application/ld+json">${jsonLd(item)}</script>`).join('')}
  <script>${loadingBootstrap}</script><link rel="icon" href="/assets/mark.svg" type="image/svg+xml"><link rel="stylesheet" href="/assets/app.css?v=11"><script src="/assets/study.js?v=7" defer></script>
  ${publicPage && ctx.metricPage ? `<script async src="/assets/learning-metrics.js" referrerpolicy="no-referrer" data-page="${esc(ctx.path)}" data-kind="${esc(ctx.metricPage)}"></script>` : ''}</head>
  <body><a class="skip" href="#main">Skip to content</a><header class="site-head"><div class="head-inner">${brandmark()}
  <nav aria-label="Main navigation">${nav(active)}</nav>
  <div class="account-nav">${appearance}${ctx.session?.email ? button('My account', '/account', 'quiet', 'person') : `<a class="signin" href="${authPath('login', next)}">Sign in</a>${button('Create account', authPath('register', next), 'primary')}`}</div></div></header>
  <main id="main" class="frame">${content}</main><footer class="site-foot"><div>${brandmark()}<p>We are an independent study platform. We are not affiliated with or endorsed by any certification provider. We do not guarantee a passing score, certification, or any other result. Always check the provider’s official resources for current requirements.</p></div><nav aria-label="Footer">${nav()}<a href="${editorialPath}">Editorial policy and corrections</a></nav></footer></body></html>`;
}
export function courseState(progress, course) {
  const completedIds = new Set(
    progress.completions.filter((item) => item.course === course.id).map((item) => item.module),
  );
  const done = new Set(
    course.modules.filter((mod) => completedIds.has(mod.id)).map((mod) => mod.id),
  );
  const attempts = progress.attempts.filter((item) => item.course === course.id);
  return { done, attempts, next: course.modules.find((mod) => !done.has(mod.id)) };
}
export function activityRows(attempts, kind, id) {
  const records = attempts.filter((a) => a.kind === kind && a.activity === id);
  return {
    ongoing: records.find((a) => a.finished === null),
    latest: records.find((a) => a.finished !== null),
  };
}
export const courseCrumbs = (course) => [
  ['Course library', '/courses'],
  [course.shortTitle, coursePath(course)],
];
