// The preview server.

import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { root } from '../build.mjs';
import { ROBOTS, ROBOTS_TXT, ROBOTS_TXT_OPEN, RULES, SIGNED_IN, fail, step } from './common.mjs';
import { headersFor } from '../lib/demo.mjs';
import { config } from './headers.mjs';

export const PORTS = (process.env.HOMESM_WEBSITE_PORTS || '19310-19319').split('-').map(Number);
if (PORTS.length !== 2 || !PORTS.every((port) => Number.isInteger(port) && port > 0 && port < 65536) || PORTS[0] > PORTS[1]) {
  console.error('HOMESM_WEBSITE_PORTS must be two ports, as first-last');
  process.exit(1);
}

// 13. The preview server sends the headers, on every answer.
export const server = step('the preview server sends every header on every answer', async ({ site }) => {
  const robotsTxt = RULES.index === 'open' ? ROBOTS_TXT_OPEN(RULES.origin) : ROBOTS_TXT;
  let child;
  let port;
  for (port = PORTS[0]; port <= PORTS[1]; port++) {
    child = spawn(process.execPath, [join(root, 'tools', 'serve.mjs'), String(port)], { stdio: ['ignore', 'pipe', 'ignore'] });
    const up = await new Promise((resolve) => {
      child.stdout.on('data', (data) => /Serving/.test(String(data)) && resolve(true));
      child.on('exit', () => resolve(false));
    });
    if (up) break;
    child = undefined;
  }
  if (!child) {
    fail(`no free port from ${PORTS[0]} to ${PORTS[1]} for the preview server`);
    return '';
  }
  let answers = 0;
  try {
    const ask = async (path, { method = 'GET', status = 200, type, location } = {}) => {
      const what = `${method} ${path}`;
      let response;
      let body;
      try {
        response = await fetch(`http://127.0.0.1:${port}${path}`, { method, redirect: 'manual' });
        body = await response.text();
      } catch (error) {
        throw new Error(`${what}: no answer (${error.cause?.code ?? error.message}); the requests after it were not sent`);
      }
      answers++;
      if (response.status !== status) fail(`${what}: status ${response.status}, expected ${status}`);
      for (const [name, value] of Object.entries(headersFor(config.headers, process.env))) {
        if (response.headers.get(name) !== value) fail(`${what}: ${name} is ${JSON.stringify(response.headers.get(name))}`);
      }
      const expected = status === 200 ? config.cache.find((entry) => path.startsWith(entry.prefix))?.['Cache-Control'] : config.cacheWithoutFile;
      if (response.headers.get('cache-control') !== expected) fail(`${what}: Cache-Control is ${JSON.stringify(response.headers.get('cache-control'))}, expected ${JSON.stringify(expected)}`);
      if (type && !(response.headers.get('content-type') ?? '').startsWith(type)) fail(`${what}: Content-Type is ${response.headers.get('content-type')}`);
      if (response.headers.get('location') !== (location ?? null)) fail(`${what}: Location is ${JSON.stringify(response.headers.get('location'))}`);
      if (response.headers.get('set-cookie') !== null) fail(`${what}: a cookie is set`);
      return body;
    };
    const types = { css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', txt: 'text/plain', xml: 'application/xml', html: 'text/html', webp: 'image/webp', png: 'image/png' };
    for (const url of site.files) {
      const type = url.endsWith('/') ? 'text/html' : types[/\.([a-z0-9]+)$/.exec(url)?.[1] ?? ''];
      await ask(url, { type });
    }
    if ((await ask('/robots.txt', { type: 'text/plain' })) !== robotsTxt) fail(`GET /robots.txt: not exactly ${JSON.stringify(robotsTxt)}`);
    if ((await ask('/robots.txt', { method: 'HEAD', type: 'text/plain' })) !== '') fail('HEAD /robots.txt: a body was sent');
    // The page a maker's cloud sends a browser to is the same page whatever
    // its address carries, and a redirect to it keeps what the address carried.
    const signedIn = await ask(SIGNED_IN, { type: 'text/html' });
    if ((await ask(`${SIGNED_IN}?code=AbC%2F1&state=st4te`, { type: 'text/html' })) !== signedIn) fail(`GET ${SIGNED_IN}?code=…: not the page ${SIGNED_IN}`);
    if ((await ask(`${SIGNED_IN}?error=access_denied`, { type: 'text/html' })) !== signedIn) fail(`GET ${SIGNED_IN}?error=…: not the page ${SIGNED_IN}`);
    await ask('/signed-in?code=AbC%2F1&state=st4te', { status: 301, location: '/signed-in/?code=AbC%2F1&state=st4te' });
    await ask('/install', { status: 301, location: '/install/' });
    await ask('/releases%2Fservers', { status: 301, location: '/releases/servers/' });
    // A redirect never leads to another host, and no request stops the server.
    await ask('/%2Fmybrand.example/..%2Fdocs', { status: 404 });
    await ask('//mybrand.example/install', { status: 404 });
    await ask('/%5Cmybrand.example/..%5Cdocs', { status: 404 });
    await ask('/x%0d%0aSet-Cookie:a=b/..%2Fdocs', { status: 400, type: 'text/plain' });
    await ask('/docs%00', { status: 400, type: 'text/plain' });
    await ask('/%E0%A4%A', { status: 400, type: 'text/plain' });
    const missing = await ask('/no-such-page/', { status: 404, type: 'text/html' });
    if (!missing.includes('Page not found') || !missing.includes(`content="${ROBOTS}"`)) fail('GET /no-such-page/: not the 404 page');
    await ask('/assets/no-such-file.css', { status: 404 });
    await ask('/..%2f..%2fpackage.json', { status: 404 });
    await ask('/%2e%2e/%2e%2e/headers.json', { status: 404 });
    if ((await ask('/', { method: 'HEAD' })) !== '') fail('HEAD /: a body was sent');
    await ask('/', { method: 'POST', status: 405 });
    if (child.exitCode !== null) fail('the preview server stopped');
  } catch (error) {
    fail(error.message);
  } finally {
    child.kill();
  }
  return `${answers} answers on port ${port}`;
});
