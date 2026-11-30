const timer = document.querySelector('[data-remaining]');
if (timer) {
  const end = performance.now() + Number(timer.dataset.remaining);
  const display = timer.querySelector('span');
  function tick() {
    const remaining = Math.max(0, Math.ceil((end - performance.now()) / 1000));
    if (!remaining) {
      window.location.reload();
      return;
    }
    const minutes = Math.floor(remaining / 60);
    display.textContent = minutes + ':' + String(remaining % 60).padStart(2, '0') + ' left';
    window.setTimeout(tick, 1000);
  }
  tick();
}

const quiz = document.querySelector('form[data-quiz]');
quiz?.addEventListener('submit', async (event) => {
  const button = event.submitter;
  if (button?.value !== 'check') return;
  event.preventDefault();
  if (quiz.hasAttribute('aria-busy')) return;

  const fields = new URLSearchParams(new FormData(quiz, button));
  if (fields.has('multiple') && fields.getAll('answer').length !== Number(fields.get('multiple'))) {
    const first = quiz.querySelector('input[name="answer"]');
    first.setCustomValidity('Select ' + fields.get('multiple') + ' answers.');
    first.reportValidity();
    first.setCustomValidity('');
    return;
  }
  const options = quiz.querySelector('fieldset');
  const status = quiz.querySelector('[role="status"]');
  quiz.setAttribute('aria-busy', 'true');
  button.dataset.navigating = '';
  options.disabled = true;
  status.textContent = '';
  try {
    let response = await fetch(quiz.action, { method: 'POST', body: fields });
    // A retry can reach an answer already graded by the first request.
    if (response.status === 409) response = await fetch(quiz.action);
    if (!response.ok) throw new Error('Answer check failed');

    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    const graded = page.querySelector('form[data-quiz]');
    const feedback = graded?.querySelector('#feedback');
    if (!feedback || graded.elements.namedItem('index').value !== fields.get('index')) {
      // Another tab may already have advanced or finished this attempt.
      location.replace(quiz.action);
      return;
    }
    const moveFocus = quiz.contains(document.activeElement);
    const { scrollX, scrollY } = window;
    quiz.replaceWith(graded);
    if (moveFocus) feedback.focus({ preventScroll: true });
    window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
  } catch {
    status.textContent = status.parentElement.dataset.saveError;
  } finally {
    options.disabled = false;
    delete button.dataset.navigating;
    quiz.removeAttribute('aria-busy');
  }
});

const exam = document.querySelector('form[data-autosave]');
if (exam) {
  const status = exam.querySelector('[role="status"]');
  let queue = null;
  let changes = 0;
  exam.addEventListener('change', (event) => {
    if (event.target.name !== 'answer') return;
    const revision = ++changes;
    const fields = new URLSearchParams(new FormData(exam));
    fields.set('go', 'save');
    status.dataset.saving = '';
    status.textContent = 'Saving answer…';
    queue = (queue ?? Promise.resolve())
      .then(async () => {
        const response = await fetch(exam.action, { method: 'POST', body: fields });
        if (!response.ok) throw new Error('Save failed');
        if (changes === revision) status.textContent = 'Answer saved';
        const current = document.querySelector('.question-map [aria-current="step"]');
        const answered = fields.getAll('answer').length === Number(fields.get('multiple') || 1);
        if (current && current.classList.contains('answered') !== answered) {
          current.classList.toggle('answered', answered);
          current.setAttribute(
            'aria-label',
            'Question ' + (Number(current.value) + 1) + (answered ? ', answered' : ', unanswered'),
          );
          const count = document.querySelector('[data-answered-count]');
          count.textContent = String(Number(count.textContent) + (answered ? 1 : -1));
        }
      })
      .catch(() => {
        if (changes === revision) status.textContent = status.parentElement.dataset.saveError;
      })
      .finally(() => {
        if (changes === revision) {
          delete status.dataset.saving;
          queue = null;
        }
      });
  });
  exam.addEventListener('submit', (event) => {
    // Once autosave settles, let the original click submit the form natively.
    if (!queue) return;
    event.preventDefault();
    const action = event.submitter;
    if (exam.dataset.submitting) return;
    exam.dataset.submitting = 'true';
    queue.finally(() => {
      delete exam.dataset.submitting;
      exam.requestSubmit(action || undefined);
    });
  });
}

const outline = document.querySelector('.outline-toggle');
outline?.addEventListener('click', () => {
  outline.setAttribute('aria-expanded', String(outline.getAttribute('aria-expanded') !== 'true'));
});

const appearance = document.querySelector('.theme-picker select');
if (appearance) {
  appearance.addEventListener('change', () => {
    const value = appearance.value;
    document.documentElement.dataset.theme = value;
    const maxAge = value === 'system' ? 0 : 31536000;
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `strata-theme=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
  });
  // Restored documents can predate a preference change on another page.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    const saved =
      document.cookie.match(/(?:^|;\s*)strata-theme=(light|dark)(?:;|$)/)?.[1] ?? 'system';
    appearance.value = saved;
    document.documentElement.dataset.theme = saved;
  });
}

// During a slow document request, keep the current page readable and mark the
// initiating control. Native navigation still owns submission, history and focus.
window.navigation?.addEventListener('navigate', (event) => {
  if (event.destination.sameDocument || event.downloadRequest != null ||
      new URL(event.destination.url).origin !== location.origin) return;
  const source = (event.sourceElement ?? document.activeElement)?.closest('a, button, form');
  const control = source instanceof HTMLFormElement
    ? source.querySelector('button[type="submit"]')
    : source;
  if (!control) return;
  const pending = setTimeout(() => {
    control.dataset.navigating = '';
    control.setAttribute('aria-busy', 'true');
  }, 150);
  function clear() {
    clearTimeout(pending);
    delete control.dataset.navigating;
    control.removeAttribute('aria-busy');
    window.removeEventListener('pagehide', clear);
    event.signal.removeEventListener('abort', clear);
  }
  event.signal.addEventListener('abort', clear, { once: true });
  window.addEventListener('pagehide', clear, { once: true });
});
