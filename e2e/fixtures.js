import { once } from 'node:events';
import { test as base } from '@playwright/test';
import { createApp } from '../app/http.js';

export const test = base.extend({
  baseURL: async ({}, use) => {
    await using server = createApp({ database: ':memory:' });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    await use('http://127.0.0.1:' + server.address().port);
  },
});
