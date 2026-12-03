// Count aggregate learning events from public catalog pages. State is local to this tab.
(() => {
  const script = document.currentScript;
  const path = script.dataset.page;
  const key = 'lgc-learning-source-v1';
  const timeout = 30 * 60 * 1000;
  const publicPath = /^\/(?:courses|guides|exams|labs)(?:\/[a-z0-9-]+){0,3}$/;
  const educators = new Map([
    ['https://microsoftlearning.github.io', 'microsoftlearning_pages'],
    ['https://swcarpentry.github.io', 'software_carpentry_pages'],
  ]);
  const optedOut = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  function readJourney() {
    try {
      if (optedOut()) { sessionStorage.removeItem(key); return; }
      const journey = JSON.parse(sessionStorage.getItem(key));
      if (journey && publicPath.test(journey.source) && Array.isArray(journey.seen) && Date.now() - journey.at < timeout) {
        if (journey.referral && ![...educators.values()].includes(journey.referral)) delete journey.referral;
        return journey;
      }
    } catch { /* Tab storage can be disabled. */ }
  }
  function save(journey) {
    try {
      journey.at = Date.now();
      sessionStorage.setItem(key, JSON.stringify(journey));
      return true;
    } catch { return false; }
  }
  const previous = readJourney();
  if (optedOut()) return;
  const navigated = performance.getEntriesByType('navigation')[0]?.type === 'navigate';
  const referrerOrigin = document.referrer && new URL(document.referrer).origin;
  const external = referrerOrigin !== location.origin;
  const initial = !previous || (navigated && external) ? { source: path, referral: educators.get(referrerOrigin), seen: [] } : previous;
  if (!save(initial)) return;

  function once(event, target) {
    // Reload from storage so a page restored from the back-forward cache sees later events.
    const journey = readJourney();
    const mark = event + ':' + target;
    if (!journey || journey.seen.includes(mark)) return;
    journey.seen.push(mark);
    if (!save(journey)) return;
    const body = new URLSearchParams({ event, source: journey.source, target });
    if (journey.referral) body.set('referral', journey.referral);
    fetch('/learning-metrics', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
      headers: { 'X-Learning-Metric': '1' }, body,
    }).catch(() => {});
  }
  let timer;
  function visible() {
    clearTimeout(timer);
    if (document.visibilityState !== 'visible') return;
    if (readJourney()?.source === path) once('entrance', path);
    if (script.dataset.kind === 'lesson') timer = setTimeout(() => once('qualified_lesson_open', path), 10000);
  }
  visible();
  document.addEventListener('visibilitychange', visible);
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented) return;
    const target = new URL(link.href);
    if (target.origin === location.origin && target.pathname !== path && /^\/guides\/[a-z0-9-]+\/practice-questions$/.test(target.pathname)) {
      once('sample_click', target.pathname);
    }
  });
  document.addEventListener('formdata', event => {
    const form = event.target;
    if (form.method !== 'post') return;
    const action = new URL(form.action);
    if (action.origin !== location.origin || !/^\/courses\/[a-z0-9-]+\/(?:exam\/[a-z0-9-]+\/start|modules\/[a-z0-9-]+\/complete)$/.test(action.pathname)) return;
    const journey = readJourney();
    if (journey) {
      event.formData.set('learning_source', journey.source);
      if (journey.referral) event.formData.set('learning_referral', journey.referral);
    }
  });
})();
