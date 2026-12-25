// What Amplify and Render do, on this computer: builds the client for an API on another site, serves
// those files over HTTPS with no header of their own, and passes HTTPS requests on to the API.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  API_PORT,
  API_TLS_PORT,
  API_URL,
  FRAME_HOST,
  UNPARTITIONED,
  WEB_PORT,
  WEB_URL,
} from './addresses.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const temp = mkdtempSync(join(tmpdir(), 'sweety-sites-'));
const dist = join(temp, 'dist');
const [keyFile, certFile] = [join(temp, 'key.pem'), join(temp, 'cert.pem')];

// A certificate that signs itself, made anew for each run. The browser of the tests accepts it.
execFileSync(
  'openssl',
  ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=sweety-tests',
    '-keyout', keyFile, '-out', certFile],
  { stdio: 'ignore' }
);
execFileSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir'], {
  cwd: fileURLToPath(new URL('../../client', import.meta.url)),
  env: { ...process.env, VITE_API_URL: API_URL },
  stdio: 'inherit',
});

const tls = { key: readFileSync(keyFile), cert: readFileSync(certFile) };

function passToApi(incoming, outgoing) {
  const { method, url: path, headers } = incoming;
  const passed = request({ host: '127.0.0.1', port: API_PORT, method, path, headers }, (answer) => {
    const sent = { ...answer.headers };
    if (headers['user-agent']?.endsWith(UNPARTITIONED) && sent['set-cookie']) {
      sent['set-cookie'] = sent['set-cookie'].map((cookie) => cookie.replace('; Partitioned', ''));
    }
    outgoing.writeHead(answer.statusCode, sent);
    answer.pipe(outgoing);
  });
  passed.on('error', () => outgoing.destroy());
  incoming.pipe(passed);
}

function servePage(incoming, outgoing) {
  if (incoming.headers.host.startsWith(FRAME_HOST)) {
    outgoing.setHeader('Content-Type', TYPES['.html']);
    outgoing.end(`<iframe title="Framed" src="${WEB_URL}/dashboard" width="900" height="700"></iframe>`);
    return;
  }
  const path = normalize(new URL(incoming.url, 'https://pages').pathname);
  const file = join(dist, path);
  // As the rewrite of a static host: every address without a file is the app.
  const served = extname(path) && existsSync(file) ? file : join(dist, 'index.html');
  outgoing.setHeader('Content-Type', TYPES[extname(served)] ?? 'application/octet-stream');
  outgoing.end(readFileSync(served));
}

createServer(tls, passToApi).listen(Number(API_TLS_PORT), '127.0.0.1');
// Last: the tests start when this one answers.
createServer(tls, servePage).listen(Number(WEB_PORT), '127.0.0.1');
