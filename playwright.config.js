import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    // Include the scrollbar gutter when checking narrow layouts in headless Chromium.
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
  },
});
