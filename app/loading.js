import { createHash } from 'node:crypto';

// Run before first paint. DOMContentLoaded also fires if a deferred script fails.
export const loadingBootstrap = `(() => {
  const root = document.documentElement;
  root.dataset.loadingUi = '';
  root.dataset.pageLoading = '';
  root.setAttribute('aria-busy', 'true');
  function reveal() {
    delete root.dataset.pageLoading;
    root.removeAttribute('aria-busy');
  }
  document.addEventListener('DOMContentLoaded', reveal, { once: true });
  // Keep server-rendered controls usable even if a script request stalls.
  document.addEventListener('keydown', reveal, { once: true });
  document.addEventListener('pointerdown', reveal, { once: true });
  function settleImage(event) {
    if (event.target instanceof HTMLImageElement) event.target.dataset.settled = '';
  }
  document.addEventListener('load', settleImage, true);
  document.addEventListener('error', settleImage, true);
})();`;

export const loadingScriptHash = createHash('sha256').update(loadingBootstrap).digest('base64');
