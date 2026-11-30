import { createApp } from './app/http.js';

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const server = createApp({
  database: process.env.DATABASE_PATH,
  publicOrigin: process.env.PUBLIC_ORIGIN,
  trustedProxy: process.env.TRUSTED_PROXY_IP,
});
server.listen(port, host, () =>
  console.log('Let’s Get Certified is listening at http://' + host + ':' + server.address().port),
);
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => server.close());
