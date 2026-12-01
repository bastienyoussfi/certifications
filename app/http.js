import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog } from './catalog.js';
import { openStore } from './store.js';
import { handleRequest } from './routes.js';
import { ribbon } from './ribbon.js';

async function readAsset(directory, name) {
  if (directory === 'assets' && name === 'ribbon.svg') return ribbon;
  try {
    return await readFile(join(root, directory === 'assets' ? 'public' : 'screenshots', name));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

export function createApp({
  database = join(root, 'data', 'strata.sqlite'),
  publicOrigin,
  trustedProxy,
  catalog = loadCatalog(),
  recordMetric,
} = {}) {
  const configured = publicOrigin ? new URL(publicOrigin) : null;
  if (
    configured &&
    (!['https:', 'http:'].includes(configured.protocol) ||
      configured.pathname !== '/' ||
      configured.search ||
      configured.hash ||
      configured.username ||
      configured.password)
  )
    throw new Error('PUBLIC_ORIGIN must be an HTTP(S) origin');
  const store = openStore(database);
  const server = createServer(async (req, res) => {
    const peer = req.socket.remoteAddress;
    const forwarded = req.headers['x-real-ip'];
    const address =
      peer === trustedProxy && typeof forwarded === 'string' && isIP(forwarded) ? forwarded : peer;
    const response = await handleRequest(
      { method: req.method, url: req.url, headers: new Headers(req.headers), body: req },
      { store, catalog, publicOrigin: configured?.origin, address, readAsset, recordMetric },
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  server.requestTimeout = 30000;
  server.on('close', () => store.close());
  return server;
}
