// The way to the live demo, in both states of site.json's demo.status: while
// it is not open no page names the demo's address; once it is, every button
// leads to the demo page's launch area, whose script shows this week's
// password. The page is built without the password and without the demo.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { root } from '../build.mjs';
import { docsDir, elementsOf, fail, isPageOf, proves, readJsonFile, step, testPage, trimSlash } from './common.mjs';
import { weightOf, weightProblems } from './weight.mjs';

const DOOR = '/api/v1/demo/door';
const WORK = 'demo-work.js';

// The work of the demo's door as the core's tests have it: a challenge and
// the numbers it is solved with.
const CHALLENGE = 'AAABm3Yx2oARg0m1Jm0fF1wC7m3s0w9sQb4mJ3m0Wq8Zc1u5rJ2kT7eV6yXaPnLd';
const SOLVED = { 17: [38467, 43372, 80380, 97381, 137783, 163853, 208939, 227673], 10: [146, 1174, 1643, 3366, 3537, 3993, 5027, 5345] };

// The numbers the site's worker answers.
const numbersOf = (source, bits) => {
  const said = [];
  const context = createContext({ postMessage: (message) => said.push(message) });
  runInContext(source, context);
  context.onmessage({ data: [CHALLENGE, bits, 8] });
  return said;
};
const workProblems = (source) =>
  Object.entries(SOLVED).flatMap(([bits, numbers]) => {
    const said = JSON.stringify(numbersOf(source, Number(bits)));
    return said === JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, numbers]) ? [] : [`${WORK}: for ${bits} bits it answers ${said}`];
  });

// solve() as a script has it, without its place in the file.
const solveOf = (source) => {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const from = lines.findIndex((line) => /^\s*function solve\(/.test(line));
  const indent = /^\s*/.exec(lines[from] ?? '')[0];
  const to = lines.findIndex((line, i) => i > from && line === `${indent}}`);
  return from < 0 || to < 0 ? '' : lines.slice(from, to + 1).map((line) => line.slice(indent.length)).join('\n');
};

// Where the links and the launch area of a page lead. `open` is whether the
// demo is; `url` its address.
export const demoProblems = (html, where, { open, url }) => {
  const found = [];
  const elements = elementsOf(html);
  const origin = new URL(url).origin;
  const demoPage = isPageOf(where, '/demo/');
  const areas = elements.filter(({ tag }) => tag.attrs.id === 'open').map(({ tag }) => tag);
  const doors = elements.filter(({ tag }) => 'data-demo-door' in tag.attrs).map(({ tag }) => tag);
  if (demoPage && areas.length !== 1) found.push(`${where}: no launch area, #open, to which the demo's own page leads`);
  if (doors.length !== (open && demoPage ? 1 : 0)) found.push(`${where}: ${doors.length ? 'a launch area that asks the demo, where none belongs' : 'its launch area does not ask the demo'}`);
  for (const door of doors) if (door !== areas[0] || door.attrs['data-demo-door'] !== `${origin}${DOOR}`) found.push(`${where}: its launch area asks ${door.attrs['data-demo-door']}, not ${origin}${DOOR}`);
  for (const { tag, ancestors } of elements) {
    // The demo itself: only from the launch area, beside the password.
    if (tag.name === 'a' && trimSlash(tag.attrs.href ?? '') === trimSlash(url) && !('data-demo-go' in tag.attrs && ancestors.some((one) => 'data-demo-step' in one.attrs))) found.push(`${where}: a link to the demo that passes its password by; the buttons lead to /demo/#open`);
    // A button to the demo page opens the step, and is a tour while there is none.
    if (tag.name === 'a' && (tag.attrs.class ?? '').split(' ').includes('button') && isPageOf((tag.attrs.href ?? '').split('#')[0], '/demo/') && tag.attrs.href.endsWith('#open') !== open) found.push(`${where}: a button leads to ${tag.attrs.href} while the demo is ${open ? '' : 'not '}open`);
  }
  if (open && demoPage) {
    const word = elements.find(({ tag }) => 'data-demo-password' in tag.attrs)?.tag;
    if (!word || !new RegExp(`<${word.name}\\b[^>]*\\bdata-demo-password\\b[^>]*></${word.name}>`).test(html)) found.push(`${where}: the password's element is missing or not empty`);
    else if (word.attrs.translate !== 'no' || !('data-nosnippet' in word.attrs) || word.attrs.dir !== 'ltr') found.push(`${where}: the password's element is not marked translate="no", data-nosnippet and dir="ltr"`);
    if (!/<noscript>[\s\S]*?\S[\s\S]*?<\/noscript>/.test(html)) found.push(`${where}: without JavaScript nothing says that the demo needs it`);
  }
  if (!open && html.includes(origin) && !where.startsWith('/docs/')) found.push(`${where}: it names ${origin} while the demo is not open`);
  return found;
};

export const demo = step('the demo: in both states of site.json every button leads where it must, the launch area asks the demo only and holds no password, and the work is the core\'s', ({ builtWith, modules, liveOf }) => {
  const url = 'https://demo.home-sm.com';
  const pages = (site) => [...site.pages].filter(([where]) => !where.startsWith('/docs/') && !where.startsWith('/releases/'));
  let looked = 0;
  for (const open of [true, false]) {
    const site = builtWith(`demo-${open}`, { settings: { demo: { status: open ? 'available' : 'soon', url } }, pseudo: true });
    for (const [where, html] of pages(site)) {
      for (const problem of demoProblems(html, where, { open, url })) fail(`with the demo ${open ? '' : 'not '}open: ${problem}`);
      looked++;
    }
    // Every language has the button on its first page and on Features.
    for (const locale of liveOf(true)) {
      for (const path of ['/', '/features/']) {
        if (!modules.some((module) => module.path === path)) continue;
        const prefix = locale.segment ? `/${locale.segment}` : '';
        if (!(site.pages.get(`${prefix}${path}`) ?? '').includes(`href="${prefix}/demo/${open ? '#open' : ''}"`)) fail(`with the demo ${open ? '' : 'not '}open: ${prefix}${path} has no button to ${prefix}/demo/${open ? '#open' : ''}`);
      }
    }
    if (open) for (const problem of weightProblems(weightOf({ ...site, pages: new Map([...site.pages].filter(([where]) => isPageOf(where, '/demo/'))) }))) fail(`with the demo open: ${problem}`);
  }

  // The work is solve() of the door's own page: the same numbers for the
  // core's challenge and, where the HomeSM tree is beside the documents, the
  // same text.
  const source = readFileSync(join(root, 'site', 'scripts', WORK), 'utf8');
  for (const problem of workProblems(source)) fail(problem);
  const core = join(docsDir, '..', 'crates', 'homesm-core', 'src', 'demo', 'door', 'page.js');
  if (existsSync(core) && (!solveOf(source) || solveOf(source) !== solveOf(readFileSync(core, 'utf8')))) fail(`site/scripts/${WORK}: solve() is not the one of homesm's crates/homesm-core/src/demo/door/page.js`);
  for (const numbers of Object.entries(SOLVED)) {
    for (const n of numbers[1]) if (createHash('sha256').update(CHALLENGE + n.toString(16).padStart(8, '0')).digest().readUInt32BE() >>> (32 - Number(numbers[0])) !== 0) fail(`tools/check/demo.mjs: ${n} does not solve the challenge for ${numbers[0]} bits`);
  }

  // The labels of the app and the names of the demo's story that the pages
  // quote, as the app writes them, in every language of the site it speaks.
  const quoted = readJsonFile(join(root, 'site', 'data', 'app-words.json'));
  for (const { tag } of readJsonFile(join(root, 'site', 'i18n', 'locales.json'))) {
    const file = join(docsDir, '..', 'ui', 'src', 'text', 'locales', `${tag}.json`);
    if (!existsSync(file)) continue;
    const its = readJsonFile(file);
    for (const [label, key] of Object.entries(quoted.keys)) if (quoted.words[tag]?.[label] !== its[key]) fail(`site/data/app-words.json: "${label}" is "${quoted.words[tag]?.[label]}" in ${tag}, and "${its[key]}" in the app (node tools/app-words.mjs <homesm checkout>)`);
    const story = join(docsDir, '..', 'demo', 'texts', `${tag}.json`);
    if (!existsSync(story)) continue;
    const told = readJsonFile(story).texts;
    for (const name of quoted.names) if (quoted.words[tag]?.[name] !== told[name]) fail(`site/data/app-words.json: "${name}" is "${quoted.words[tag]?.[name]}" in ${tag}, and "${told[name]}" in the demo (node tools/app-words.mjs <homesm checkout>)`);
  }

  const area = (over = '', word = '') => `<div id="open" data-demo-door="${url}${DOOR}"><noscript><p>x</p></noscript><div data-demo-step><output dir="ltr" translate="no" data-nosnippet data-demo-password>${word}</output><a href="${url}" data-demo-go>x</a></div></div>${over}`;
  const page = (body, at = '/demo/') => testPage({ url: at, body });
  const cases = proves(
    ([html, where, open]) => demoProblems(html, where, { open, url }),
    'the way to the demo',
    [
      [[page(area('', 'maple-lantern-27')), '/demo/', true], 'the password\'s element is missing or not empty'],
      [[page(area().replace(' data-nosnippet', '')), '/demo/', true], 'is not marked translate="no", data-nosnippet and dir="ltr"'],
      [[page(area().replace(`${url}${DOOR}`, `https://brand.example${DOOR}`)), '/demo/', true], 'its launch area asks https://brand.example'],
      [[page(area().replace(/<noscript>.*<\/noscript>/, '')), '/demo/', true], 'without JavaScript nothing says'],
      [[page('<p>x</p>'), '/demo/', true], 'no launch area, #open'],
      [[page(area(`<a href="${url}/">x</a>`)), '/demo/', true], 'a link to the demo that passes its password by'],
      [[page(`<a class="button primary" href="/de/demo/">x</a>`, '/de/'), '/de/', true], 'a button leads to /de/demo/ while the demo is open'],
      [[page(`<a class="button primary" href="/demo/#open">x</a>`, '/'), '/', false], 'a button leads to /demo/#open while the demo is not open'],
      [[page(area()), '/demo/', false], 'where none belongs'],
      [[page(`<p>${url}</p>`, '/'), '/', false], 'while the demo is not open'],
    ],
    [
      [[page(area()), '/demo/', true], 'the launch area of an open demo'],
      [[page('<div id="open"></div>'), '/demo/', false], 'the launch area of a demo that is not open'],
      [[page(`<a class="button primary" href="/de/demo/#open">x</a><a href="/de/demo/">x</a>`, '/de/'), '/de/', true], 'a button to the launch area and the navigation\'s link'],
    ],
  );
  const workCases = proves(workProblems, 'the work', [[source.replace('0x428a2f98', '0x428a2f99'), 'for 17 bits it answers']]);
  return `${looked} pages, ${existsSync(core) ? 'solve() as in homesm\'s door, ' : ''}${cases + workCases} test cases`;
});
