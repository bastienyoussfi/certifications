import { courseLabel } from './course-logos.js';
import { coursePath, modulePath, entriesFor } from './course-paths.js';
import { startControl } from './courses.js';
import { scoring, correctAnswer } from './learning-store.js';
import {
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
  hidden,
  icon,
  layout,
  number,
  percent,
  submitButton,
} from './ui.js';

const questionText = (value) => esc(value).replace(/`([^`]+)`/g, '<code>$1</code>');

const answeredFully = (q, answer) => Array.isArray(q.a)
  ? Array.isArray(answer) && answer.length === q.a.length
  : Number.isInteger(answer);
const answerText = (q, answer) => [answer].flat().map(i => questionText(q.o[i])).join(' · ');

export function accountPage(ctx, mode, next, error = '', email = '') {
  const register = mode === 'register';
  if (ctx.session.email)
    return layout(ctx, {
      title: 'My account',
      description: 'Manage your study session.',
      content: `<div class="account-page"><section class="form-card">${eyebrow('Learning workspace', 'person')}<h1>My account</h1><p>Signed in as <strong>${esc(ctx.session.email)}</strong>.</p><div class="actions">${button('My progress', '/progress')}${form('/account/logout', ctx, submitButton('Sign out', 'outline'))}</div></section></div>`,
    });
  const title = register ? 'Create your account' : 'Welcome back';
  const other = register ? 'login' : 'register';
  const control = `<label>Email address<input name="email" type="email" autocomplete="email" maxlength="254" value="${esc(email)}" required></label>
    <label>Password<input name="password" type="password" autocomplete="${register ? 'new-password' : 'current-password'}" ${register ? 'minlength="12"' : ''} maxlength="256" required></label>
    ${register ? '<small>Use at least 12 characters.</small>' : ''}${submitButton(register ? 'Create account' : 'Sign in', 'primary', 'arrow')}`;
  return layout(ctx, {
    title,
    description: 'Sign in to save certification study progress across devices.',
    content: `<div class="account-page"><section class="form-card">${eyebrow('Learning workspace', 'layers')}<h1>${title}</h1><p>${register ? 'Keep your lessons, quiz results, and timed exams together across devices.' : 'Sign in to pick up your course where you left off.'}</p>
    ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
    ${form('/account/' + mode, ctx, hidden('next', next) + control, 'auth-form')}
    <p class="form-alt">${register ? 'Already have an account?' : `New to ${brand}?`} <a href="${authPath(other, next)}">${register ? 'Sign in' : 'Create an account'}</a></p></section></div>`,
  });
}

export function dashboard(ctx, catalog, progress) {
  const history = progress.attempts.filter((a) => catalog.has(a.course));
  const studied = [...catalog.values()].filter(
    (c) =>
      history.some((a) => a.course === c.id) || progress.completions.some((p) => p.course === c.id),
  );
  const list = studied.length || catalog.size > 1 ? studied : [...catalog.values()];
  return layout(ctx, {
    title: 'My progress',
    description: 'Your modules, quiz results and exams.',
    active: 'progress',
    content: `<div class="inner directory">
    ${eyebrow('Your workspace', 'chart')}<h1>My progress</h1>
    ${ctx.session.email ? '' : `<div class="guest-note">${icon('person')}<span>You’re studying as a guest. <a href="${authPath('register')}">Create an account</a> to keep your progress across devices.</span></div>`}
    ${list.length ? '' : `<p>Choose a course to start tracking your progress.</p>${button('Browse courses', '/courses', 'primary', 'arrow')}`}
    ${list
      .map((c) => {
        const state = courseState(progress, c);
        const count = state.done.size;
        const outstanding = state.attempts.find((a) => !a.finished);
        const nextUrl = outstanding
          ? attemptPath(outstanding.id)
          : state.next
            ? modulePath(c, state.next)
            : coursePath(c) + (c.exams.length ? '/exams#study' : '');
        return `<section class="directory-item">${courseLabel(c)}<h2>${esc(c.shortTitle)}</h2><p>${count} of ${c.modules.length} modules completed · ${percent(count, c.modules.length)}%</p><progress max="${c.modules.length}" value="${count}" aria-label="Course completion"></progress>
      <div class="actions">${button(outstanding ? 'Resume ' + outstanding.kind : state.next ? 'Study ' + state.next.title : c.exams.length ? 'Practice for the exam' : 'Review course', nextUrl, 'primary', 'arrow')}${button('Course overview', coursePath(c), 'outline')}</div></section>`;
      })
      .join('')}
    <section class="history"><h2>Assessment history</h2>${history.length ? `<div class="source-list">${history.map((a) => `<a href="${attemptPath(a.id)}"><span><small>${esc(catalog.get(a.course).shortTitle)} · ${a.kind === 'exam' ? 'Mock exam' : 'Module quiz'} · ${day(a.started)}</small><strong>${esc(a.title)}</strong></span><b>${a.finished ? percent(a.correct, a.total) + '%' : 'Resume'}</b>${icon('chevron', 15)}</a>`).join('')}</div>` : '<p>Take a module quiz or mock exam to see your results here.</p>'}</section></div>`,
  });
}

function resultsPage(ctx, course, a) {
  const { domains, correct, total } = scoring(a.questions, a.answers);
  const unscoredCount = a.questions.length - total;
  const incomplete = a.questions.filter((q, i) => !q.unscored && !answeredFully(q, a.answers[i])).length;
  const entry = entriesFor(course, a.kind).find((e) => e.id === a.activity);
  const mod = a.kind === 'quiz' ? entry : null;
  const scores = Object.entries(domains).sort(
    ([, x], [, y]) => x.correct / x.total - y.correct / y.total,
  );
  const taskLessons = new Map(course.modules.flatMap(lesson =>
    (lesson.objectives ?? []).map(task => [task, lesson])));
  const taskLink = question => {
    const lesson = taskLessons.get(question.task);
    if (!lesson) return '';
    const url = modulePath(course, lesson) + '#task-' + question.task.replace('.', '-');
    return `<p><a href="${esc(url)}">Review task ${esc(question.task)} · ${esc(lesson.title)}</a></p>`;
  };
  const missed = scores.find(([, v]) => v.correct < v.total)?.[0];
  const missedQuestion = a.questions.find((q, i) => !q.unscored && q.domain === missed && !correctAnswer(q.a, a.answers[i]));
  const suggested = missed && (mod ?? taskLessons.get(missedQuestion?.task) ?? course.modules.find(m => m.domain === missed));
  const next = mod && course.modules[mod.index + 1];
  let followUp = button('Return to course', coursePath(course), 'primary');
  if (mod)
    followUp = next
      ? button('Next module', modulePath(course, next), 'primary', 'arrow')
      : button(course.exams.length ? 'Go to mock exams' : 'Return to course', coursePath(course) + (course.exams.length ? '/exams#study' : ''), 'primary', 'arrow');
  if (suggested)
    followUp = button(
      'Review ' + suggested.title,
      modulePath(course, suggested),
      'primary',
      'arrow',
    );
  return layout(ctx, {
    title: a.title + ' results',
    description: 'Your assessment score, explanations, and objective breakdown.',
    active: 'progress',
    content: `<div class="inner directory">
  ${crumbs([...courseCrumbs(course), ['Results']])}${eyebrow(a.kind === 'exam' ? 'Mock exam results' : 'Module quiz results', 'chart')}<h1>${esc(a.title)}</h1>
  <div class="score-panel"><strong>${percent(correct, total)}<small>%</small></strong><div><h2>${correct} of ${total} correct</h2><p>${incomplete} unanswered or incomplete${unscoredCount ? ' among scored items · ' + unscoredCount + ' unscored items' : ''} · Completed ${day(a.finished)}</p></div></div>
  <h2>Results by objective</h2><div class="breakdown">${scores.map(([id, score]) => `<div><span>${esc(course.domains[id] ?? id)}</span><b>${score.correct} / ${score.total}</b><progress aria-label="${esc(course.domains[id] ?? id)}" value="${score.correct}" max="${score.total}"></progress></div>`).join('')}</div>
  <div class="actions">${followUp}${entry ? startControl(ctx, course, a.kind, entry, [a], 'outline') : ''}${button('My progress', '/progress', 'quiet')}</div>
  <section class="history"><h2>Answer review</h2><div class="groups">${a.questions.map((q, i) => `<details class="review"><summary><span class="result-icon ${correctAnswer(q.a, a.answers[i]) ? 'right' : 'miss'}">${correctAnswer(q.a, a.answers[i]) ? '✓' : '−'}</span><span>${number(i + 1)}. ${questionText(q.q)}${q.unscored ? ' · Unscored practice item' : ''}</span>${icon('down', 15)}</summary><div><p><strong>Your answer</strong> · ${a.answers[i] === null ? 'Unanswered' : answerText(q, a.answers[i])}</p>${!correctAnswer(q.a, a.answers[i]) ? `<p><strong>Correct answer</strong> · ${answerText(q, q.a)}</p>` : ''}<p>${questionText(q.e)}</p>${taskLink(q)}</div></details>`).join('')}</div></section></div>`,
  });
}

export function assessmentPage(ctx, course, a, confirm) {
  if (a.finished) return resultsPage(ctx, course, a);
  const quiz = a.kind === 'quiz';
  const complete = a.answers.map((ans, i) => answeredFully(a.questions[i], ans));
  const answered = complete.filter(Boolean).length;
  const itemCount = a.questions.length;
  const q = a.questions[a.position];
  const selected = a.answers[a.position];
  const checked = quiz && selected !== null;
  const url = attemptPath(a.id);
  const name = quiz ? 'Module quiz' : 'Mock exam';
  const remaining = Math.max(0, a.deadline - Date.now());
  const seconds = Math.ceil(remaining / 1000);
  const timer = a.deadline
    ? `<span class="timer" data-remaining="${remaining}">${icon('clock', 16)}<span>${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} left</span></span>`
    : '';
  if (confirm && !quiz)
    return layout(ctx, {
      title: 'Submit exam',
      description: 'Confirm the end of your exam.',
      content: `<div class="account-page"><section class="form-card">${eyebrow(name, 'flag')}<h1>Submit your exam?</h1><p>You have answered ${answered} of ${itemCount} questions. Submitting ends the attempt. ${a.total < itemCount ? 'Only the ' + a.total + ' scored questions contribute to your result.' : (itemCount - answered) + ' unanswered or incomplete questions will score zero.'}</p>${timer}<div class="actions">${form(url, ctx, hidden('index', a.position) + hidden('go', 'submit') + submitButton('Submit exam'))}${button('Keep working', url, 'outline')}</div></section></div>`,
    });
  let actions = '';
  function move(action, label, style = 'outline', skip = false) {
    return `<button class="button ${style}" type="submit" name="go" value="${action}" ${skip ? 'formnovalidate' : ''}>${label}</button>`;
  }
  if (quiz) {
    actions = checked
      ? move(
          answered === itemCount ? 'submit' : a.answers.indexOf(null),
          answered === itemCount ? 'View results' : 'Next question',
          'primary',
        )
      : move('check', 'Check answer', 'primary');
  } else {
    actions += a.position
      ? move(a.position - 1, 'Previous', 'outline', true)
      : '<button type="button" class="button outline" disabled>Previous</button>';
    if (a.position < itemCount - 1)
      actions += move(a.position + 1, 'Save and continue', 'primary', true);
    actions += move(
      'confirm',
      'Review and submit',
      a.position === itemCount - 1 ? 'primary' : 'quiet',
      true,
    );
  }
  const multiple = Array.isArray(q.a);
  const keys = [q.a].flat();
  const choices = [selected].flat();
  const options = q.o
    .map(
      (
        option,
        i,
      ) => `<label class="option ${checked && keys.includes(i) ? 'correct' : ''} ${checked && choices.includes(i) && !keys.includes(i) ? 'incorrect' : ''}">
  <input type="${multiple ? 'checkbox' : 'radio'}" name="answer" value="${i}" ${choices.includes(i) ? 'checked' : ''} ${checked ? 'disabled' : ''} ${quiz && !checked && !multiple ? 'required' : ''}><span class="letter">${String.fromCharCode(65 + i)}</span><span>${questionText(option)}</span></label>`,
    )
    .join('');
  const feedback = checked
    ? `<div class="feedback" id="feedback" tabindex="-1"><strong>${correctAnswer(q.a, selected) ? 'Correct.' : 'Correct answer: ' + keys.map(i => String.fromCharCode(65 + i)).join(', ') + '.'}</strong> ${questionText(q.e)}</div>`
    : '';
  const formMode = quiz ? 'data-quiz' : 'data-autosave';
  const errorHint = quiz ? 'Couldn’t check your answer. Try again.' : 'Use Save and continue to save your answer.';
  const status = checked ? '' : `<div class="save-feedback" data-save-error="${errorHint}"><small class="save-status" role="status"></small></div>`;
  const grid = !quiz
    ? `<aside class="question-map"><h2>Question navigator</h2><p><span data-answered-count>${answered}</span> of ${itemCount} answered</p><div>${complete.map((done, i) => `<button form="question-form" type="submit" name="go" value="${i}" formnovalidate aria-label="Question ${i + 1}${done ? ', answered' : ', unanswered'}" ${i === a.position ? 'aria-current="step"' : ''} class="${done ? 'answered' : ''}">${i + 1}</button>`).join('')}</div></aside>`
    : '';
  return layout(ctx, {
    title: a.title + ' · ' + name,
    description: 'Certification practice assessment.',
    content: `<div class="inner">${crumbs([...courseCrumbs(course), [name]])}
  ${eyebrow(name, quiz ? 'quiz' : 'clock')}<h1 class="assessment-h1">${esc(a.title)}</h1>
  <div class="assessment-workspace"><div class="assessment-grid"><section class="question-card" id="question" tabindex="-1" aria-labelledby="question-number"><div class="assessment-title"><p id="question-number" class="eyebrow">Question ${number(a.position + 1)} / ${number(itemCount)}</p>${timer}</div>
  <form id="question-form" method="post" action="${url}" ${formMode}>${hidden('csrf', ctx.session.csrf)}${hidden('index', a.position)}
  ${multiple && !checked ? hidden('multiple', keys.length) : ''}
  ${q.scenario ? eyebrow(q.scenario) : ''}<fieldset><legend>${questionText(q.q)}${multiple ? ' Select ' + keys.length + ' answers.' : ''}</legend><div class="options">${options}</div></fieldset>${feedback}<div class="actions">${actions}</div>${status}</form></section>${grid}</div>
  <a class="text-link" href="/progress">${icon('chart', 16)} Back to my progress</a></div></div>`,
  });
}
