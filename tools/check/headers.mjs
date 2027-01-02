// What the host does: the response headers of headers.json and the preview
// gate of edge.json.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../build.mjs';
import { ROBOTS, OUTSIDE_GATE, SIGNED_IN, fail, step, tagsOf, loads, addressesOf, outsideGate, ASSET_FOLDERS, RULES, proves } from './common.mjs';

// The response policy but for the hosts a script may ask (cspProblems).
export const CSP = ["base-uri 'none'", "default-src 'none'", "form-action 'none'", "frame-ancestors 'none'", "img-src 'self'", "script-src 'self'", "style-src 'self'", "worker-src 'self'"];

// The response policy: exactly CSP, with connect-src of the public demo,
// which the demo page asks for this week's password after the visitor's
// press, and of the catalogue's own address when the marketplace refreshes its
// list in the browser: its host serves everybody's files.
export const cspProblems = (csp, rules = RULES) => {
  const expected = [...CSP];
  expected.push(`connect-src ${[rules.publicDemo, ...(rules.liveRefresh ? [rules.catalogueUrl] : [])].join(' ')}`);
  expected.sort();
  const directives = (csp ?? '').split(';').map((part) => part.trim().replace(/\s+/g, ' ')).filter(Boolean).sort();
  return JSON.stringify(directives) === JSON.stringify(expected) ? [] : [`headers.json: the Content-Security-Policy is not exactly ${expected.join('; ')}`];
};

// What the edge leaves outside the preview gate, and the page that is there.
export const edge = step('edge.json: outside the preview gate are /robots.txt and /signed-in/, which loads nothing from behind it', ({ site }) => {
  const edge = JSON.parse(readFileSync(join(root, 'edge.json'), 'utf8'));
  if (JSON.stringify(edge.previewGate?.outside) !== JSON.stringify(OUTSIDE_GATE)) fail(`edge.json: previewGate.outside is not ${JSON.stringify(OUTSIDE_GATE)}`);
  for (const entry of OUTSIDE_GATE) {
    if (entry.path && !site.files.includes(entry.path)) fail(`${entry.path} is outside the gate and is not on the site`);
    if (entry.prefix && !site.pages.has(entry.prefix)) fail(`${entry.prefix} is outside the gate and is not a page of the site`);
  }
  // Under a prefix that is outside the gate there is the page and what it loads, and nothing more.
  const loaded = new Set();
  for (const [url, html] of site.pages) {
    if (!outsideGate(url)) continue;
    for (const tag of tagsOf(html)) {
      if (!loads(tag)) continue;
      for (const attr of ['href', 'src', 'srcset']) if (attr in tag.attrs) for (const address of addressesOf(attr, tag.attrs[attr])) loaded.add(address);
    }
  }
  const open = site.files.filter((url) => outsideGate(url));
  for (const url of open) {
    if (url !== '/robots.txt' && url !== SIGNED_IN && !loaded.has(url)) fail(`${url} is outside the preview gate and no page there loads it`);
  }
  for (const url of loaded) if (!open.includes(url)) fail(`${url} is loaded by a page outside the preview gate and is behind it`);
  return `${open.length} addresses outside the gate`;
});

// 11. The headers file.
export const config = JSON.parse(readFileSync(join(root, 'headers.json'), 'utf8'));
const maxAge = (value) => Number(/max-age=(\d+)/.exec(value ?? '')?.[1] ?? NaN);

// The headers of one value: no sniffing of types; no referrer, for the
// address of /signed-in/ holds a code and no request the browser makes from
// the page names it; no window shared with a page of another site that this
// one opens or that opens it (Cross-Origin-Opener-Policy); HSTS for a year.
export const fixedHeaderProblems = (headers) => [
  ...(headers['X-Content-Type-Options'] === 'nosniff' ? [] : ['headers.json: X-Content-Type-Options is not nosniff']),
  ...(headers['Referrer-Policy'] === 'no-referrer' ? [] : ['headers.json: Referrer-Policy is not no-referrer']),
  ...(headers['Cross-Origin-Opener-Policy'] === 'same-origin' ? [] : ['headers.json: Cross-Origin-Opener-Policy is not same-origin']),
  ...(maxAge(headers['Strict-Transport-Security']) >= 31536000 ? [] : ['headers.json: Strict-Transport-Security is shorter than a year']),
];

export const headers = step('headers.json: X-Robots-Tag by index, the response policy by site.json, nosniff, no referrer, Cross-Origin-Opener-Policy same-origin, HSTS, the cache rules', () => {
  const { headers, cache } = config;
  // While index is closed every response says noindex. Once it is open the
  // pages say what they say; the header would forbid them all (docs/deploy.md).
  if (RULES.index === 'closed' && headers['X-Robots-Tag'] !== ROBOTS) fail(`headers.json: X-Robots-Tag is not "${ROBOTS}"`);
  if (RULES.index === 'open' && 'X-Robots-Tag' in headers) fail('headers.json: X-Robots-Tag is there while index is open, and would keep every page from search engines');
  for (const name of ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy', 'Cross-Origin-Opener-Policy', 'Strict-Transport-Security', 'Permissions-Policy']) {
    if (!headers[name]) fail(`headers.json: no ${name}`);
  }
  // The policy starts from nothing and allows the site's own style sheet,
  // pictures, script files and workers: no script or style text in a page,
  // nothing loaded from another host, no request made by a script but to the
  // demo, no form, no frame; site.json's switch adds the catalogue's refresh.
  for (const problem of cspProblems(headers['Content-Security-Policy'])) fail(problem);
  const alone = CSP.join('; ');
  const today = `${alone}; connect-src ${RULES.publicDemo}`;
  const refresh = { ...RULES, liveRefresh: true };
  const cases = proves(
    ([csp, rules]) => cspProblems(csp, rules),
    'the response policy',
    [
      [[`${today}; frame-src https://brand.example`, RULES], 'is not exactly'],
      [[today.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'"), RULES], 'is not exactly'],
      [[alone, RULES], `connect-src ${RULES.publicDemo}`],
      [[`${alone}; connect-src https:`, RULES], 'is not exactly'],
      [[`${alone}; connect-src ${RULES.publicDemo} https://brand.example`, RULES], 'is not exactly'],
      [[today.replace("worker-src 'self'", "worker-src 'self' blob:"), RULES], 'is not exactly'],
      [[today, refresh], `connect-src ${RULES.publicDemo} ${RULES.catalogueUrl}`],
      [[`${alone}; connect-src ${RULES.publicDemo} ${new URL(RULES.catalogueUrl).origin}`, refresh], 'is not exactly'],
    ],
    [
      [[today, { ...RULES, liveRefresh: false }], 'today\'s policy'],
      [[`connect-src ${RULES.publicDemo} ${RULES.catalogueUrl}; ${alone}`, refresh], 'the policy with the catalogue\'s refresh'],
    ],
  );
  for (const problem of fixedHeaderProblems(headers)) fail(problem);
  const fixedCases = proves(
    fixedHeaderProblems,
    'the fixed headers',
    [
      [{ ...headers, 'X-Content-Type-Options': 'sniff' }, 'X-Content-Type-Options is not nosniff'],
      [{ ...headers, 'Referrer-Policy': 'origin' }, 'Referrer-Policy is not no-referrer'],
      [{ ...headers, 'Cross-Origin-Opener-Policy': 'unsafe-none' }, 'Cross-Origin-Opener-Policy is not same-origin'],
      [Object.fromEntries(Object.entries(headers).filter(([name]) => name !== 'Cross-Origin-Opener-Policy')), 'Cross-Origin-Opener-Policy is not same-origin'],
      [{ ...headers, 'Strict-Transport-Security': 'max-age=86400' }, 'Strict-Transport-Security is shorter than a year'],
    ],
    [[headers, 'headers.json']],
  );
  const rule = (path) => cache.find((entry) => path.startsWith(entry.prefix))?.['Cache-Control'];
  for (const folder of ASSET_FOLDERS) {
    if (!(maxAge(rule(`${folder}x`)) >= 31536000) || !/immutable/.test(rule(`${folder}x`))) fail(`headers.json: the hashed files under ${folder} are not cached for a year, immutable`);
  }
  if (!(maxAge(rule(SIGNED_IN)) <= 3600)) fail(`headers.json: the page ${SIGNED_IN} is cached for more than an hour`);
  if (!(maxAge(rule('/')) <= 3600)) fail('headers.json: pages are cached for more than an hour');
  if (!(maxAge(config.cacheWithoutFile) <= 3600)) fail('headers.json: answers without a file are cached for more than an hour');
  return `${cases + fixedCases} test cases`;
});
