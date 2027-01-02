#!/usr/bin/env node
// A local preview: serves dist/ on 127.0.0.1 with exactly the headers that
// headers.json lists, the way the real host must.
//
//   node tools/serve.mjs [port]      the port also from PORT; 19310 unless given
//
// A folder's address ends with a slash and serves its index.html; the same
// address without the slash is redirected to it, with the query it came with;
// an address with no file gets 404.html and the status 404; an address that
// cannot be read gets 400. /robots.txt is the one the build wrote, or
// site/robots.txt, which forbids everything, when nothing is built.
//
// HOMESM_WEBSITE_DEMO, the address of a demo the site was built with, stands
// in the response policy in place of the public demo's (tools/lib/demo.mjs).

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { headersFor } from './lib/demo.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const { headers: written, cache, cacheWithoutFile } = JSON.parse(readFileSync(join(root, 'headers.json'), 'utf8'));
const headers = headersFor(written, process.env);
const builtRobots = join(dist, 'robots.txt');
const robotsTxt = Buffer.from(readFileSync(existsSync(builtRobots) ? builtRobots : join(root, 'site', 'robots.txt'), 'utf8').replace(/\r\n/g, '\n'));
const port = Number(process.argv[2] ?? process.env.PORT ?? 19310);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};
const plainText = { 'Content-Type': 'text/plain; charset=utf-8' };

const isFile = (file) => existsSync(file) && statSync(file).isFile();

// The decoded path of a request and its query as it was sent ("?…", or
// nothing); null when the path cannot be decoded or holds a control
// character. The address is read as a path on this host whatever it starts
// with, so "//name/" is a path and never another host.
const targetOf = (url) => {
  if (!url.startsWith('/')) return null;
  try {
    const { pathname, search } = new URL(`http://127.0.0.1${url}`);
    const path = decodeURIComponent(pathname);
    return /[\x00-\x1f\x7f]/.test(path) ? null : { path, search };
  } catch {
    return null;
  }
};

// A path that names a place under dist/ and nothing else: no ".." part, no
// empty part ("//") and no backslash. Only such a path is served or
// redirected, so a redirect never leads to another host.
const isPlain = (path) => !path.includes('\\') && !path.includes('//') && !path.split('/').includes('..');

const server = createServer((request, response) => {
  const { path, search } = targetOf(request.url) ?? { path: null, search: '' };
  const send = (status, more, body) => {
    const cacheControl = status === 200 ? cache.find((rule) => path.startsWith(rule.prefix))?.['Cache-Control'] : cacheWithoutFile;
    response.writeHead(status, { ...headers, ...(cacheControl ? { 'Cache-Control': cacheControl } : {}), ...more });
    response.end(request.method === 'HEAD' ? undefined : body);
  };
  const sendFile = (status, file, body = readFileSync(file)) => {
    send(status, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Length': body.length }, body);
  };
  const answer = () => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return send(405, { Allow: 'GET, HEAD', ...plainText }, 'Only GET and HEAD are answered.\n');
    }
    if (path === null) return send(400, plainText, 'This address cannot be read.\n');
    if (path === '/robots.txt') return sendFile(200, 'robots.txt', robotsTxt);
    const file = resolve(dist, `.${path}`);
    const inside = isPlain(path) && (file === dist || file.startsWith(dist + sep));
    if (inside && path.endsWith('/') && isFile(join(file, 'index.html'))) return sendFile(200, join(file, 'index.html'));
    if (inside && !path.endsWith('/') && isFile(file)) return sendFile(200, file);
    if (inside && !path.endsWith('/') && isFile(join(file, 'index.html'))) {
      // The address of the folder that was found, written from its place under
      // dist/. The query stays: the page /signed-in/ is opened with its answer in it.
      const parts = relative(dist, file).split(sep).filter(Boolean).map(encodeURIComponent);
      return send(301, { Location: `${parts.length ? `/${parts.join('/')}/` : '/'}${search}`, 'Content-Length': 0 }, '');
    }
    const notFound = join(dist, '404.html');
    if (isFile(notFound)) return sendFile(404, notFound);
    return send(404, plainText, 'Not found. Build the site first: node tools/build.mjs\n');
  };

  // No request stops the preview: one that fails is answered with 400 and the headers.
  try {
    answer();
  } catch (error) {
    console.error(`${request.method} ${JSON.stringify(request.url)}: ${error.message}`);
    if (response.headersSent) response.destroy();
    else send(400, plainText, 'This request cannot be answered.\n');
  }
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use` : error.message);
  process.exit(error.code === 'EADDRINUSE' ? 3 : 1);
});
server.listen(port, '127.0.0.1', () => console.log(`Serving dist/ at http://127.0.0.1:${port}/`));
