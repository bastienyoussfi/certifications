import comparisons from '../guides/comparisons.json' with { type: 'json' };
import { coursePath, modulePath } from './course-paths.js';
import { brand, crumbs, day, editorialPath, esc, layout, publisher } from './ui.js';

export const guideRoot = '/guides';
const directoryTitle = 'Certification preparation guides';
const link = (href, label) => `<a href="${esc(href)}">${esc(label)}</a>`;
export const studyPlanPath = course => guideRoot + '/' + course.id + '/study-plan';
export const practicePath = course => guideRoot + '/' + course.id + '/practice-questions';
export const practiceCaseId = (course, item = course.preparation.cases[0]) => 'case-' + item.id;
export const examBriefPath = course => guideRoot + '/' + course.id + '/' + course.preparation.examBrief.slug;
const courseName = course => /^[A-Z]+-[A-Z0-9]+$/.test(course.preparation.label)
  ? course.title + ' (' + course.preparation.label + ')' : course.title;
const planTitle = course => 'How to prepare for ' + courseName(course);
const practiceTitle = course => course.preparation.label + ' practice questions with explanations';

export function guideEntries(catalog) {
  const entries = [];
  for (const course of catalog.values()) {
    const prep = course.preparation;
    if (!prep) continue;
    entries.push(
      { kind: 'plan', path: studyPlanPath(course), title: planTitle(course),
        description: prep.summary, introduction: prep.introduction, courses: [course], date: prep.published },
      { kind: 'practice', path: practicePath(course), title: practiceTitle(course),
        description: prep.practiceIntro, courses: [course], date: prep.published },
    );
    if (prep.examBrief) {
      const { title, summary, published } = prep.examBrief;
      entries.push({ kind: 'brief', path: examBriefPath(course), title, description: summary, courses: [course], date: published, modified: prep.examBrief.revision?.modified });
    }
  }
  for (const comparison of comparisons) {
    const courses = comparison.paths.map(path => catalog.get(path.course));
    if (courses.every(course => course?.preparation)) {
      entries.push({ kind: 'comparison', path: guideRoot + '/compare/' + comparison.slug,
        title: comparison.title, description: comparison.description,
        date: comparison.published, courses, comparison });
    }
  }
  return entries;
}

function guideLinks(entries) {
  return '<ul>' + entries.map(entry => '<li>' + link(entry.path, entry.title) + '</li>').join('') + '</ul>';
}

export function guidesDirectory(ctx, entries) {
  const breadcrumbs = [['Course library', '/courses'], [directoryTitle]];
  const description = 'Compare certification paths across providers, check the exam edition and format, and find a study plan or original practice questions with worked answers.';
  const plans = entries.filter(entry => entry.kind === 'plan');
  const compare = entries.filter(entry => entry.kind === 'comparison');
  const providers = Map.groupBy(plans, entry => entry.courses[0].provider);
  return layout(ctx, {
    title: directoryTitle, description, publicPage: true, active: 'guides', breadcrumbs,
    schema: {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: directoryTitle,
      url: ctx.origin + guideRoot, description, mainEntity: {
        '@type': 'ItemList', numberOfItems: entries.length,
        itemListElement: [...compare, ...entries.filter(entry => entry.kind !== 'comparison')].map((entry, i) => ({
          '@type': 'ListItem', position: i + 1, name: entry.title, url: ctx.origin + entry.path,
        })),
      },
    },
    content: `<div class="inner directory guide-directory">${crumbs(breadcrumbs)}
      <header class="page-intro"><h1 id="guide-directory">${directoryTitle}</h1><p class="lead">Compare the exams, check the cost and format for your certification, or try a study plan and worked practice questions.</p></header>
      <div class="prose">${compare.length ? '<h2 id="compare-certifications">Which certification should I take?</h2>' + guideLinks(compare) : ''}
      ${[...providers].map(([name, set]) => '<h2 id="provider-' + esc(encodeURIComponent(name)) + '">' + esc(name) + ' preparation guides</h2><div class="guide-list">' + set.map(({ courses: [course] }) =>
        `<section><h3 id="guides-${esc(course.id)}">${esc(courseName(course))}</h3><p>${esc(course.preparation.introduction)}</p>
           ${guideLinks(entries.filter(entry => entry.kind !== 'comparison' && entry.courses[0] === course))}</section>`).join('') + '</div>').join('')}
      </div></div>`,
  });
}

function lessonLink(course, id, section) {
  const mod = course.modules.find(item => item.id === id);
  return link(modulePath(course, mod) + (section ? '#' + section.id : ''), section?.label ?? mod.title);
}

function studyPlan(course) {
  const prep = course.preparation;
  const base = coursePath(course);
  const recording = course.sources.find(source => /freecodecamp/i.test(source.title));
  const papers = course.exams.map(exam =>
    `<li>${esc(exam.title)} — ${exam.questions.length} questions in ${exam.minutes} minutes.</li>`).join('');
  return `<h2 id="starting-point">Where should I start?</h2><p>${esc(prep.startingPoint)}</p>
    ${prep.editionGuide ? '<p>' + link(examBriefPath(course) + '#' + prep.editionGuide.target, prep.editionGuide.label) + '.</p>' : ''}
    <p>Check your exam edition and objective list before choosing topics. ${lessonLink(course, course.modules[0].id)}.</p>
    <h2 id="study-order">What should I study first?</h2>${prep.steps.map(step =>
      `<section><h3 id="step-${esc(step.id)}">${esc(step.title)}</h3><p>${esc(step.body)}</p><p>Work through the lesson and its quiz. ${lessonLink(course, step.module)}.</p></section>`).join('')}
    <h2 id="weekly-schedule">How do I fit this into my week?</h2><p>${esc(prep.schedule)}</p>
    <p>${link(base, 'Full ' + prep.label + ' curriculum')} · ${link(practicePath(course), 'Try the worked practice questions')}.</p>
    <h2 id="study-resources">Which resources should I use?</h2><p>${esc(prep.resources)}</p>
    <p>${recording ? link(recording.url, recording.title) + ' · ' : ''}${link(base + '/resources#study', 'See the course sources')}.</p>
    <h2 id="exam-review">How do I know what to review before the exam?</h2><p>${esc(prep.review)}</p>
    <p>Reserve an uninterrupted block for each of the timed practice papers in this course. ${link(base + '/exams#study', 'See the mock exam formats')}.</p><ul>${papers}</ul>`;
}

function practiceWalkthrough(course) {
  const prep = course.preparation;
  const exams = link(coursePath(course) + '/exams#study', 'Take a timed ' + prep.label + ' practice exam');
  return `<p>Commit to a choice before opening its explanation. Each original practice case includes a follow-up that changes the decision.</p>
    ${prep.cases.map(item => `<section><h2 id="${esc(practiceCaseId(course, item))}">${esc(item.topic)}</h2><p>${esc(item.question)}</p>
      <ol type="A">${item.options.map(option => `<li>${esc(option)}</li>`).join('')}</ol>
      <details class="worked-case"><summary>Show answer and reasoning</summary><p><strong>${esc(item.options[item.answer])}</strong></p><p>${esc(item.reason)}</p>
      <h3 id="variation-${esc(item.id)}">Change the scenario</h3><p>${esc(item.variant)}</p></details>
      <p>Review the underlying decision. ${lessonLink(course, item.module, item.lessonSection)}. ${exams}.</p></section>`).join('')}
    <h2 id="practice-review">What should I practice next?</h2><p>${esc(prep.review)}</p>`;
}

function examBrief(course) {
  const brief = course.preparation.examBrief;
  const { worked, image } = brief;
  const revision = brief.revision;
  const source = revision && brief.facts.find(fact => fact.id === revision.sourceFact);
  const change = revision ? `<section><h2 id="edition-change">What changed in this exam edition?</h2>
    <p>Effective <time datetime="${esc(revision.effective)}">${day(revision.effective)}</time>. ${esc(revision.summary)}
    ${link(source.url, source.sourceLabel)}.</p></section>` : '';
  return `${change}${brief.facts.map(fact =>
    `<section><h2 id="${esc(fact.id)}">${esc(fact.question)}</h2><p>${esc(fact.answer)} ${link(fact.url, fact.sourceLabel)}.</p></section>`).join('')}
    ${image ? `<figure class="shot"><img src="${esc(image.path)}" alt="${esc(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy"><figcaption>${esc(image.caption)}</figcaption></figure>` : ''}
    <h2 id="study-exercise">${esc(brief.heading)}</h2><p>${esc(brief.intro)}</p>
    ${brief.steps.map(step => `<section><h3 id="step-${esc(step.id)}">${esc(step.heading)}</h3><p>${esc(step.body)}</p>
      <p>${lessonLink(course, step.module)}</p></section>`).join('')}
    <h2 id="worked-example">${esc(worked.title)}</h2><p>${esc(worked.prompt)}</p>
    <details class="worked-case"><summary>Show the worked answer</summary><p>${esc(worked.answer)}</p></details>`;
}

function comparePaths(entry) {
  const { comparison, courses } = entry;
  return `<h2 id="exam-overlap">Where do the exams overlap?</h2><p>${esc(comparison.overlap)}</p>
    <h2 id="worked-scenario">One scenario, two decisions</h2><p>${esc(comparison.scenario)}</p>
    ${comparison.paths.map((path, i) => `<section><h3 id="path-${esc(path.course)}">${esc(path.title)}</h3><p>${esc(path.body)}</p>
      <p>${lessonLink(courses[i], path.module, path.anchor && { id: path.anchor, label: 'Try the ' + courses[i].preparation.label + ' lab' })} · ${link(studyPlanPath(courses[i]), courses[i].preparation.label + ' study plan')}.</p></section>`).join('')}
    <h2 id="choosing-a-path">How should I choose my starting point?</h2><p>${esc(comparison.nextStep)}</p>`;
}

export function guidePage(ctx, entry, entries) {
  const { courses, title, description, date, path } = entry;
  const course = courses[0];
  const trailName = entry.kind === 'brief' ? title : entry.kind === 'comparison'
    ? courses.map(c => c.preparation.label).join(' vs ')
    : course.preparation.label + (entry.kind === 'plan' ? ' study plan' : ' practice questions');
  const breadcrumbs = [['Course library', '/courses'], [directoryTitle, guideRoot], [trailName]];
  const related = entries.filter(other => other !== entry && other.courses.some(c => courses.includes(c)) &&
    (entry.kind !== 'comparison' || other.kind === 'practice'));
  const sources = courses.map(c => c.sources.find(source => source.official) ?? c.sources[0]);
  const body = entry.kind === 'comparison' ? comparePaths(entry)
    : entry.kind === 'brief' ? examBrief(course)
    : entry.kind === 'plan' ? studyPlan(course) : practiceWalkthrough(course);
  const citations = new Set(sources.map(source => source.url));
  const brief = entry.kind === 'brief' ? course.preparation.examBrief : null;
  for (const fact of brief?.facts ?? []) citations.add(fact.url);
  const leadSources = new Map(brief?.leadSources?.map(id => {
    const fact = brief.facts.find(item => item.id === id);
    return [fact.url, fact.sourceLabel];
  }));
  const image = brief?.image;
  const url = ctx.origin + path;
  return layout(ctx, {
    title, description, publicPage: true, active: 'guides', breadcrumbs, image,
    schema: {
      '@context': 'https://schema.org', '@type': 'Article', '@id': url + '#article',
      url, mainEntityOfPage: url, headline: title, description, inLanguage: 'en', isAccessibleForFree: true,
      datePublished: date, ...(entry.modified ? { dateModified: entry.modified } : {}), author: publisher(ctx.origin),
      ...(image ? { image: { '@type': 'ImageObject', url: ctx.origin + image.path,
        width: image.width, height: image.height, caption: image.caption } } : {}),
      citation: [...citations],
      about: courses.map(c => ({ '@type': 'Course', '@id': ctx.origin + coursePath(c) + '#course', name: c.title })),
    },
    content: `<div class="inner">${crumbs(breadcrumbs)}<div class="lesson-grid"><article class="reader">
      <h1 id="guide-title">${esc(title)}</h1><p class="lead">${esc(entry.introduction ?? description)}</p>
      ${leadSources.size ? `<p class="section-intro">Sources checked <time datetime="${esc(brief.reviewed)}">${day(brief.reviewed)}</time>. ${esc(brief.scope)} ${[...leadSources].map(([href, label]) => link(href, label)).join(' · ')}.</p>` : ''}
      <p class="section-intro">By ${link(editorialPath, brand)} · Published <time datetime="${esc(date)}">${day(date)}</time>${entry.modified ? ' · Updated <time datetime="' + esc(entry.modified) + '">' + day(entry.modified) + '</time>' : ''}</p>
      <div class="prose"><p>${courses.map((c, i) => link(sources[i].url, 'Official guide · ' + c.version)).join(' · ')}</p>
      ${body}</div></article><aside class="guide-related prose"><h2 id="related-guides">Related guides</h2>${guideLinks(related)}
      <h2 id="course-sources">Courses and sources</h2><ul>${courses.map(c => `<li>${link(coursePath(c), c.title)}</li><li>${link(coursePath(c) + '/resources#study', c.preparation.label + ' resources')}</li>`).join('')}</ul></aside></div></div>`,
  });
}
