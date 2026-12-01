import { createHash } from 'node:crypto';

// Register before images, links and controls are parsed. The server-rendered
// document is already readable while the optional assessment script downloads.
export const loadingBootstrap = String.raw`(() => {
  document.documentElement.dataset.loadingUi = '';
  function settleImage(event) {
    if (event.target instanceof HTMLImageElement) event.target.dataset.settled = '';
  }
  document.addEventListener('load', settleImage, true);
  document.addEventListener('error', settleImage, true);

  document.addEventListener('click', event => {
    const outline = event.target.closest?.('.outline-toggle');
    if (outline) outline.setAttribute('aria-expanded', String(outline.getAttribute('aria-expanded') !== 'true'));
  });
  document.addEventListener('change', event => {
    if (!event.target.matches('.theme-picker select')) return;
    const value = event.target.value;
    document.documentElement.dataset.theme = value;
    const maxAge = value === 'system' ? 0 : 31536000;
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = 'strata-theme=' + value + '; Path=/; Max-Age=' + maxAge + '; SameSite=Lax' + secure;
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    const saved = document.cookie.match(/(?:^|;\s*)strata-theme=(light|dark)(?:;|$)/)?.[1] ?? 'system';
    const appearance = document.querySelector('.theme-picker select');
    if (appearance) appearance.value = saved;
    document.documentElement.dataset.theme = saved;
  });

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
})();`;

export const loadingScriptHash = createHash('sha256').update(loadingBootstrap).digest('base64');
