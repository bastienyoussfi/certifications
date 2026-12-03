import { resultLinks, searchLessons } from './discovery.js';
import { examBriefPath, guideRoot, practiceCaseId, practicePath, studyPlanPath } from './guides.js';
import { courseLabel, courseMark } from './course-logos.js';
import { coursePath, modulePath, startPath } from './course-paths.js';
import {
  activityRows,
  attemptPath,
  authPath,
  brand,
  button,
  courseCrumbs,
  courseState,
  crumbs,
  day,
  esc,
  eyebrow,
  form,
  icon,
  layout,
  number,
  publisher,
  submitButton,
} from './ui.js';

export function startControl(ctx, course, kind, entry, attempts, style = 'primary') {
  const { ongoing, latest } = activityRows(attempts, kind, entry.id);
  return ongoing
    ? button('Resume ' + kind, attemptPath(ongoing.id), style, 'arrow')
    : form(
        startPath(course, kind, entry),
        ctx,
        submitButton((latest ? 'Retake ' : 'Start ') + kind, style, 'arrow'),
      );
}

function examFormat(exam) {
  const total = exam.questions.length;
  const scored = exam.questions.filter(question => !question.unscored).length;
  const scoring = scored === total ? scored + ' scored' : `${scored} scored, ${total - scored} unscored`;
  const questions = total === 1 ? '1 question' : total + ' questions';
  const duration = exam.minutes === 1 ? '1 minute' : exam.minutes + ' minutes';
  return { questions, duration, scoring, summary: `${questions} in ${duration} (${scoring})` };
}

function practiceExample(course, item) {
  return `<a href="${practicePath(course)}#${esc(practiceCaseId(course, item))}">Worked example · ${esc(item.topic)}</a>`;
}

function mockList(ctx, course, attempts) {
  const examples = course.preparation?.cases ?? [];
  const editionGuide = course.preparation?.editionGuide;
  const edition = editionGuide?.paperNote ? `<p class="section-intro">${esc(editionGuide.paperNote)}
    <a href="${examBriefPath(course)}#${esc(editionGuide.target)}">${esc(editionGuide.label)}</a>.</p>` : '';
  return `${edition}<div class="exam-list">${course.exams
    .map((exam, i) => {
      const { latest } = activityRows(attempts, 'exam', exam.id);
      const example = examples[i] ?? examples[0];
      const { questions, duration, scoring } = examFormat(exam);
      return `<article class="exam-card"><div class="small-icon">${icon('flag')}</div><div>
  ${eyebrow('Mock exam ' + number(i + 1))}<h3>${esc(exam.title)}</h3><p>${esc(exam.description)}</p>
  <div class="inline-meta"><span>${icon('quiz', 15)} ${esc(questions)}</span><span>${icon('clock', 15)} ${esc(duration)}</span><span>${esc(scoring)}</span></div>
  <div class="actions">${startControl(ctx, course, 'exam', exam, attempts, 'outline')}${latest ? `<a href="${attemptPath(latest.id)}">Last result</a>` : ''}${example ? practiceExample(course, example) : ''}</div></div></article>`;
    })
    .join('')}</div>`;
}

function curriculum(course, state) {
  const groups = Map.groupBy(course.modules, (mod) => mod.group);
  return `<div class="section-heading"><div>${eyebrow('Study path', 'book')}<h2>Course curriculum</h2></div><span class="count-note">${groups.size} sections</span></div>
    ${course.preparation ? `<p class="section-intro"><a href="${studyPlanPath(course)}">${esc(course.preparation.label)} study plan</a> · <a href="${practicePath(course)}">Worked practice questions</a>${course.preparation.examBrief ? ` · <a href="${examBriefPath(course)}">${esc(course.preparation.examBrief.title)}</a>` : ''}</p>` : ''}
    <div class="groups">${[...groups]
      .map(
        (
          [name, modules],
          i,
        ) => `<details class="group" ${modules.includes(state.next ?? course.modules[0]) ? 'open' : ''}><summary>
    <span class="group-num">${number(i + 1)}</span><span class="group-label">${esc(name)}<small>${modules.length} ${modules.length === 1 ? 'module' : 'modules'}</small></span><span class="expand">${icon('down', 16)}</span></summary>
    <div class="module-list">${modules.map((mod) => `<a href="${modulePath(course, mod)}"><span class="lesson-glyph">${icon(state.done.has(mod.id) ? 'check' : 'pages', 17)}</span><span>${esc(mod.title)}<small>${mod.questions.length} quiz questions</small></span>${icon('chevron', 14)}</a>`).join('')}</div>
    </details>`,
      )
      .join('')}</div>`;
}

function plan(ctx, course, state) {
  const done = state.done.size;
  const finishedCount = (kind) =>
    new Set(state.attempts.filter((a) => a.finished && a.kind === kind).map((a) => a.activity))
      .size;
  const steps = [
    ['book', 'Read the modules', done, course.modules.length],
    ['quiz', 'Practice with quizzes', finishedCount('quiz'), course.modules.length],
    ...(course.exams.length ? [['flag', 'Take mock exams', finishedCount('exam'), course.exams.length]] : []),
  ];
  return `<aside class="study-plan"><div class="plan-head">${eyebrow('Learning workspace', 'compass')}<h2>Your study plan</h2><div class="progress-label"><span>Modules completed</span><strong>${done} / ${course.modules.length}</strong></div>
  <progress aria-label="Modules completed" max="${course.modules.length}" value="${done}"></progress></div>
  <div class="plan-body">${steps.map(([glyph, label, value, total]) => `<div>${icon(glyph)}<span>${label}</span><small>${value}/${total}</small></div>`).join('')}</div>
  <div class="plan-foot">${ctx.session.email ? button('View my progress', '/progress', 'outline', 'arrow') : `<p>Save your progress across devices with a free account.</p>${button('Create an account', authPath('register', coursePath(course)), 'outline', 'arrow')}`}</div></aside>`;
}

function sourceList(course) {
  const review = course.transcriptReview;
  const recording = review && course.sources.find(source => source.url === review.recording);
  const guide = course.sources.find(source => source.official);
  const evidence = recording && guide ? `<section class="prose" aria-labelledby="source-method"><h3 id="source-method">How this course was sourced</h3>
    <p>${esc(review.edition)}</p><p><a href="${esc(guide.url)}">Official exam guide</a> ·
    <a href="${esc(recording.url)}">${esc(recording.title)}</a> ·
    <a href="${modulePath(course, course.modules[0])}#${esc(review.anchor)}">Transcript and lesson map</a></p></section>` : '';
  const sources = evidence ? course.sources.filter(source => source !== recording && source !== guide) : course.sources;
  const links = sources.map(source => `<a href="${esc(source.url)}" rel="noopener"><span><strong>${esc(source.title)}</strong><small>${esc(new URL(source.url).hostname)}</small></span>${icon('external', 16)}</a>`).join('');
  return `<p class="section-intro">${esc(course.version)}. Sources checked ${day(course.reviewed)}.</p>${evidence}${links ? `<div class="source-list">${links}</div>` : ''}`;
}

function courseSchema(origin, course) {
  const url = origin + coursePath(course);
  return {
    '@type': 'Course',
    '@id': url + '#course',
    url,
    name: course.title,
    description: course.description,
    ...(course.socialImage ? { image: origin + course.socialImage.path } : {}),
    provider: publisher(origin),
  };
}

export function coursePage(ctx, course, progress, tab) {
  const url = coursePath(course);
  const state = courseState(progress, course);
  const official = course.sources.find(source => source.official);
  const breadcrumbs = tab === 'curriculum' ? [['Course library', '/courses'], [course.shortTitle]]
    : [...courseCrumbs(course), [tab === 'exams' ? 'Mock exams' : 'Resources']];
  const tabs = [
    ['curriculum', 'Curriculum', 'book'],
    ...(course.exams.length ? [['exams', 'Mock exams', 'flag']] : []),
    ['resources', 'Resources', 'link'],
  ];
  const stats = [
    ['pages', course.modules.length, 'Course modules'],
    ['quiz', course.quizCount, 'Quiz questions'],
    course.exams.length ? ['clock', course.exams.length, 'Mock exams'] : ['quiz', course.modules.length, 'Module quizzes'],
    ['layers', Object.keys(course.domains).length, course.exams.length ? 'Exam domains' : 'Study topics'],
  ];
  const label = course.preparation?.label ?? course.shortTitle;
  let heading = course.shortTitle;
  let title = course.pageTitle ?? course.title + ' study guide';
  let description = course.description;
  let section;
  if (tab === 'curriculum') section = curriculum(course, state);
  if (tab === 'exams') {
    heading = title = label + ' practice exams';
    const formats = [...new Set(course.exams.map(exam => examFormat(exam).summary))];
    const timing = formats.length === 1 ? 'Each paper has ' + formats[0] + '.' : 'Compare the timing and scoring for each paper below.';
    const papers = course.exams.length === 1 ? 'one free timed paper' : course.exams.length + ' free timed papers';
    description = `Take ${papers} for ${label} as a guest. ${timing}`;
    const orientation = course.modules.find(mod => ['exam-field-guide', 'exam-orientation'].includes(mod.id));
    const map = orientation && modulePath(course, orientation) + (orientation.body.includes('id="objective-map"') ? '#objective-map' : '');
    section = `<h2>Choose a practice paper</h2><p class="section-intro">Each correct answer to a scored question earns one point. Review your answers by objective after the timer ends or you submit.${map ? ` <a href="${map}">See the ${esc(label)} objective map</a>.` : ''}</p>${mockList(ctx, course, state.attempts)}`;
  }
  if (tab === 'resources') {
    heading = title = label + ' study resources';
    description = `Find the sources used in the ${label} course, including ${course.sources[0].title}. Sources checked ${day(course.reviewed)}.`;
    section = `${eyebrow('Reference library', 'link')}<h2>Course resources</h2>${sourceList(course)}`;
  }
  const primaryAction = tab === 'exams' ? button('Choose a practice paper', '#study', 'primary', 'arrow')
    : button(state.next ? (state.done.size ? 'Continue learning' : 'Start learning') : 'Review course',
      modulePath(course, state.next ?? course.modules[0]), 'primary', 'arrow');
  return layout(ctx, {
    title,
    description,
    breadcrumbs,
    image: tab === 'curriculum' ? course.socialImage : undefined,
    publicPage: true,
    active: 'library',
    schema:
      tab === 'curriculum'
        ? {
            '@context': 'https://schema.org',
            ...courseSchema(ctx.origin, course),
            educationalLevel: course.level,
            isAccessibleForFree: true,
            dateModified: course.reviewed,
            citation: course.sources.map((s) => s.url),
            syllabusSections: course.modules.map((m) => ({
              '@type': 'Syllabus',
              name: m.title,
              url: ctx.origin + modulePath(course, m),
            })),
          }
        : {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: title,
            url: ctx.origin + ctx.path,
            about: { '@type': 'Course', name: course.title, url: ctx.origin + url },
            hasPart:
              tab === 'resources'
                ? course.sources.map((source) => ({
                    '@type': 'CreativeWork',
                    name: source.title,
                    url: source.url,
                  }))
                : course.exams.map((exam) => ({
                    '@type': 'Quiz',
                    name: exam.title,
                    description: exam.description,
                    timeRequired: 'PT' + exam.minutes + 'M',
                  })),
          },
    content: `<section class="hero"><img class="hero-art" src="/assets/ribbon.svg" alt="" width="570" height="403"><div class="hero-inner">${crumbs(breadcrumbs)}
    <div class="course-kicker">${courseMark(course)}${esc(course.provider)} · ${esc(course.type)} <span class="guide-edition">${esc(course.version)}</span></div>
    <h1>${esc(heading)}</h1><p class="hero-copy">${esc(description)}</p>
    <div class="actions">${primaryAction}${course.exams.length && tab !== 'exams' ? button('View mock exams', url + '/exams#study', 'secondary', 'flag') : ''}</div>
    ${official ? `<p class="official-reference"><a href="${esc(official.url)}">${course.exams.length ? 'Official exam guide' : 'Official documentation'} ${icon('external', 14)}</a></p>` : ''}
    </div></section>
    <div class="metrics">${stats.map(([glyph, value, label]) => `<div class="metric"><span class="metric-icon">${icon(glyph, 19)}</span><div><strong>${value}</strong><span>${label}</span></div></div>`).join('')}</div>
    <nav class="course-tabs" aria-label="Course sections" id="study">${tabs.map(([id, name, glyph]) => `<a ${tab === id ? 'aria-current="page"' : ''} href="${url}${id === 'curriculum' ? '' : '/' + id}#study">${icon(glyph, 16)}${name}</a>`).join('')}</nav>
    <div class="study-grid"><section class="study-main">${section}</section>${plan(ctx, course, state)}</div>`,
  });
}

export function lessonPage(ctx, course, mod, progress) {
  const state = courseState(progress, course);
  const complete = state.done.has(mod.id);
  const next = course.modules[mod.index + 1];
  const previous = course.modules[mod.index - 1];
  const url = modulePath(course, mod);
  const breadcrumbs = [...courseCrumbs(course), [mod.title]];
  const official = course.sources.find(source => source.official);
  const label = course.preparation?.label ?? course.shortTitle;
  const examples = course.preparation?.cases.filter(item => item.module === mod.id) ?? [];
  const firstFact = mod.index === 0 && course.preparation?.examBrief?.facts[0];
  return layout(ctx, {
    title: mod.title.includes(label) ? mod.title : mod.title + ' · ' + label,
    description: mod.description,
    breadcrumbs,
    publicPage: true,
    active: 'library',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'LearningResource',
      name: mod.title,
      description: mod.description,
      url: ctx.origin + url,
      isPartOf: { '@id': ctx.origin + coursePath(course) + '#course' },
      ...(mod.modified ? { dateModified: mod.modified } : {}),
      teaches: course.domains[mod.domain],
      isAccessibleForFree: true,
      inLanguage: 'en',
      citation: mod.citations,
    },
    content: `<div class="inner">${crumbs(breadcrumbs)}
    <div class="lesson-grid"><article class="reader">${eyebrow('Module ' + number(mod.index + 1) + ' / ' + number(course.modules.length) + ' · ' + mod.group, 'book')}<h1>${esc(mod.title)}</h1><p class="lead">${esc(mod.description)}</p>
    <div class="lesson-links"><a href="#practice">${icon('quiz', 15)} Module quiz</a>${mod.videoUrl ? `<a href="${esc(mod.videoUrl)}">${icon('play', 14)} Watch this chapter</a>` : ''}</div>
    <div class="prose">${mod.body}</div><section class="practice-box" id="practice">${eyebrow('Knowledge check', 'quiz')}<h2>${esc(mod.title)} quiz</h2><p>Answer ${mod.questions.length} questions. Check each answer for an explanation.</p>
    ${examples.length ? `<p>${examples.map(item => practiceExample(course, item)).join(' · ')}</p>` : ''}
    <div class="actions completion">${startControl(ctx, course, 'quiz', mod, state.attempts)}${complete ? `<strong>${icon('check', 18)} Module completed</strong>` : form(url + '/complete', ctx, submitButton('Mark module complete', 'outline', 'check'))}</div></section>
    <nav class="reader-pagination">${previous ? button('Previous module', modulePath(course, previous), 'quiet') : ''}${button(next ? 'Next module' : course.exams.length ? 'Go to mock exams' : 'Return to course', next ? modulePath(course, next) : coursePath(course) + (course.exams.length ? '/exams#study' : ''), 'outline', 'arrow')}</nav></article>
    <aside class="lesson-side"><nav class="contents" aria-label="Course outline"><h2 class="outline-heading">Course outline</h2><button class="outline-toggle" type="button" aria-controls="course-outline" aria-expanded="false">Course outline ${icon('down', 16)}</button><ol id="course-outline">${course.modules.map((m) => `<li><a href="${modulePath(course, m)}" ${m.id === mod.id ? 'aria-current="page"' : ''}><span>${state.done.has(m.id) ? icon('check', 14) : number(m.index + 1)}</span>${esc(m.title)}</a></li>`).join('')}</ol></nav>
    <p class="section-intro">${mod.modified ? `Lesson updated <time datetime="${esc(mod.modified)}">${day(mod.modified)}</time>. ` : ''}${esc(course.version)}. Course sources checked <time datetime="${esc(course.reviewed)}">${day(course.reviewed)}</time>.</p>
    ${official ? `<a class="text-link" href="${esc(official.url)}">${icon('external', 15)} ${course.exams.length ? 'Official exam guide' : 'Official documentation'}</a>` : ''}
    ${course.preparation && mod.index === 0 ? `<a class="text-link" href="${studyPlanPath(course)}">${icon('compass', 15)} ${esc(course.preparation.label)} preparation plan</a>` : ''}
    ${firstFact ? `<a class="text-link" href="${examBriefPath(course)}#${esc(firstFact.id)}">${icon('link', 15)} ${esc(firstFact.question)}</a>` : ''}
    <a class="text-link" href="${coursePath(course)}/resources#study">${icon('link', 15)} Course sources</a></aside></div></div>`,
  });
}

const facets = [
  ['provider', 'Provider', 'All providers'],
  ['type', 'Course type', 'All types'],
  ['level', 'Level', 'All levels'],
];

export function library(ctx, catalog, progress, exams, params) {
  const title = exams ? 'Mock exams' : 'Course library';
  const courses = [...catalog.values()].filter(course => !exams || course.exams.length);
  if (params.get('provider') === 'Strata') params.set('provider', brand);
  const query = (params.get('q') ?? '').trim();
  const words = query.toLowerCase().split(/\s+/);
  const eligible = courses.filter(course => facets.every(([key]) => !params.get(key) || course[key] === params.get(key)));
  const lessons = !exams && query ? searchLessons(eligible, query) : [];
  const matching = eligible.filter(course => {
    const text = [course.title, course.shortTitle, course.provider, course.type, course.level,
      course.version, course.description, ...Object.values(course.domains)].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });
  const selects = facets.map(([key, label, placeholder]) => {
    const value = params.get(key);
    const options = new Set(courses.map(course => course[key]));
    if (value) options.add(value);
    return `<label><span>${label}</span><select name="${key}"><option value="">${placeholder}</option>${[...options].sort().map(option =>
      `<option value="${esc(option)}"${value === option ? ' selected' : ''}>${esc(option)}</option>`).join('')}</select></label>`;
  });
  const filtered = query || facets.some(([key]) => params.get(key));
  const providers = new Intl.ListFormat('en').format(
    [...new Set(courses.filter(course => course.type === 'Certification prep').map(course => course.provider))].sort(),
  );
  const subject = providers ? ` for ${providers} certifications` : '';
  const listing = {
    '@type': 'ItemList',
    name: title,
    numberOfItems: matching.length,
    itemListElement: matching.map((course, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      ...(exams
        ? { name: course.title, url: ctx.origin + coursePath(course) + '/exams' }
        : { item: { ...courseSchema(ctx.origin, course), url: ctx.origin + '/courses#' + course.id } }),
    })),
  };
  return layout(ctx, {
    title: exams ? 'Free certification practice exams' : 'Free certification study guides and courses',
    description: exams ? `Take timed mock exams${subject}. Review explanations and scores by exam objective.`
      : `Study with free lessons, quizzes and worked examples${subject}. Browse by provider, level or topic.`,
    publicPage: true,
    active: exams ? 'exams' : 'library',
    schema: {
      '@context': 'https://schema.org',
      ...(exams ? { '@type': 'CollectionPage', name: title, url: ctx.origin + ctx.path, mainEntity: listing } : listing),
    },
    content: `<div class="inner directory"><div class="page-intro"><h1>${title}</h1>${!exams && courses.some(c => c.preparation) ? `<p><a href="${guideRoot}">Compare certifications and find a study plan</a></p>` : ''}</div>
    <form class="catalog-filters" role="search" aria-label="Filter courses" method="get" action="${ctx.path}">
      <label><span>${exams ? 'Search courses' : 'Search courses, lessons and labs'}</span><input type="search" name="q" value="${esc(query)}" placeholder="Exam code or topic"></label>
      ${selects.join('')}${submitButton('Apply filters', 'primary')}
    </form>
    <div class="filter-summary"><p>${matching.length} ${matching.length === 1 ? 'course' : 'courses'}${lessons.length ? ' · ' + lessons.length + ' lesson and lab results' : ''}</p>${filtered ? `<a href="${ctx.path}">Clear filters</a>` : ''}</div>
    ${lessons.length ? '<section class="prose"><h2>Lessons and labs</h2>' + resultLinks(lessons.slice(0, 25)) +
      (lessons.length > 25 ? '<details><summary>Show ' + (lessons.length - 25) + ' more results</summary>' + resultLinks(lessons.slice(25)) + '</details>' : '') + '</section>' : ''}
    ${matching.length ? matching.map(course => `<section class="directory-item" id="${esc(course.id)}">${courseLabel(course, [course.type, course.level])}<h2><a href="${coursePath(course)}">${esc(course.shortTitle)}</a></h2><p>${esc(course.description)}</p>${exams ? mockList(ctx, course, courseState(progress, course).attempts) : `<div class="inline-meta">${icon('book', 16)} ${course.modules.length} modules${course.exams.length ? ` <span>·</span> ${course.exams.length} mock exams` : ''}</div><div class="actions">${button('Explore course', coursePath(course), 'primary', 'arrow')}</div>`}</section>`).join('') : lessons.length ? '' : '<p>No courses match these filters. Try another keyword or clear the filters.</p>'}</div>`,
  });
}
