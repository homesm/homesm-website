// The scripts of the site's pages.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
const isDirectory = (dir) => existsSync(dir) && statSync(dir).isDirectory();
import { join } from 'node:path';
import { root } from '../build.mjs';
import { compactScript } from '../lib/assets.mjs';
import { DATA_NOT_TEXT, fail, step, isFile, RULES, proves, TEXT_DATA } from './common.mjs';

// What a script of the site never does: send, open a connection, run text as code, read cookies.
export const SCRIPT_BANS = ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource', 'eval(', 'new Function', 'document.cookie', 'import('];
// The names of the ways to send, which a script never holds as a string
// either: self['fe' + 'tch'] reaches fetch as surely as fetch( does.
export const SENDING_NAMES = ['fetch', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource'];

// The string literals of a script, outside its comments and regular
// expressions, with literals joined by + taken as one ('fe' + 'tch' is
// "fetch"). A template literal is taken as it is written.
export const stringsOf = (source) => {
  const out = [];
  let i = 0;
  let last = '';
  let joining = false;
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    if (c === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      i = end < 0 ? source.length : end;
    } else if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end < 0 ? source.length : end + 2;
    } else if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      let text = '';
      while (j < source.length && source[j] !== c) {
        if (source[j] === '\\') {
          text += source[j + 1] ?? '';
          j += 2;
        } else text += source[j++];
      }
      if (joining) out[out.length - 1] += text;
      else out.push(text);
      i = j + 1;
      last = c;
      const plus = /^\s*\+\s*(?=['"`])/.exec(source.slice(i));
      joining = Boolean(plus);
      if (plus) i += plus[0].length;
    } else if (c === '/' && (last === '' || '(,=:[!&|?{};+-*%<>~^'.includes(last))) {
      // A regular expression: skipped to its end, its classes included.
      let j = i + 1;
      let inClass = false;
      while (j < source.length && (source[j] !== '/' || inClass) && source[j] !== '\n') {
        if (source[j] === '\\') j++;
        else if (source[j] === '[') inClass = true;
        else if (source[j] === ']') inClass = false;
        j++;
      }
      i = j + 1;
      last = '/';
    } else {
      if (!/\s/.test(c)) last = c;
      i++;
    }
  }
  return out;
};

// The one script that asks another host: the demo page's asks the demo's door
// for a challenge and for this week's password. Its two questions are
// written out here; the address they go to is the page's (tools/check/demo.mjs).
export const ASKING_SCRIPT = 'site/scripts/demo.js';
const QUESTIONS = ['fetch(door, {', "fetch(door + '/password', {"];
const DOOR_FROM_PAGE = "var door = area.getAttribute('data-demo-door');";
// What it never does with the password: keep it, write it into the address
// or the history, print it, or put it into the page as markup.
const KEEPING = ['localStorage', 'sessionStorage', 'indexedDB', 'caches', 'pushState', 'replaceState', 'console.', 'innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write'];
const askingProblems = (source, name) => {
  const found = [];
  const count = (text) => source.split(text).length - 1;
  if (count('fetch(') !== QUESTIONS.length || !QUESTIONS.every((question) => count(question) === 1)) found.push(`${name} fetches something other than its two questions to the demo's door`);
  if (count(DOOR_FROM_PAGE) !== 1 || /\bdoor\s*=[^=]/.test(source.replace(DOOR_FROM_PAGE, ''))) found.push(`${name} takes the address of the demo's door from elsewhere than the page's data-demo-door`);
  if (count("credentials: 'omit'") !== QUESTIONS.length) found.push(`${name} asks the demo with credentials`);
  for (const word of KEEPING) if (source.includes(word)) found.push(`${name} holds "${word}"`);
  return found;
};

// The scripts of the site's pages hold no way to send anything, to open a
// connection or to run text as code; the demo page's two questions to the
// demo and, with the marketplace's refresh on, a fetch of the catalogue's
// address are the exceptions. No string of theirs names a way to send, and
// setTimeout and setInterval are given a function, never a text to run.
export const scriptProblems = (source, name, rules = RULES) => {
  const found = [];
  if (name === ASKING_SCRIPT) found.push(...askingProblems(source, name));
  for (const banned of SCRIPT_BANS) {
    if (banned === 'fetch(' && name === ASKING_SCRIPT) continue;
    if (banned === 'fetch(' && rules.liveRefresh) {
      const quoted = rules.catalogueUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const all = source.split('fetch(').length - 1;
      const toCatalogue = [...source.matchAll(new RegExp(`fetch\\(\\s*(['"\`])${quoted}\\1`, 'g'))].length;
      if (all !== toCatalogue) found.push(`${name} fetches something other than ${rules.catalogueUrl}`);
      continue;
    }
    if (source.includes(banned)) found.push(`${name} holds "${banned}"`);
  }
  for (const text of stringsOf(source)) {
    for (const banned of SENDING_NAMES) if (text.includes(banned)) found.push(`${name} holds the string "${text}", which names ${banned}`);
  }
  if (/\bset(Timeout|Interval)\s*\(\s*['"`]/.test(source)) found.push(`${name} gives setTimeout or setInterval a text to run`);
  return found;
};

// The data-* attributes a script reads: by getAttribute('data-…'), by
// dataset.name, and 'data-' + a plural category (a count's forms). Each is
// one the check reads as text (TEXT_DATA) or one it knows is not
// (DATA_NOT_TEXT); a new one is put in one of the two.
export const dataProblems = (source, name) => {
  const read = new Set([
    ...[...source.matchAll(/getAttribute\(\s*['"](data-[a-z0-9-]+)['"]\s*\)/g)].map((m) => m[1]),
    ...[...source.matchAll(/\bdataset\.([A-Za-z0-9]+)/g)].map((m) => `data-${m[1].replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`),
    ...(/getAttribute\(\s*['"]data-['"]\s*\+/.test(source) ? ['zero', 'one', 'two', 'few', 'many', 'other'].map((category) => `data-${category}`) : []),
  ]);
  return [...read]
    .filter((attr) => !Object.hasOwn(TEXT_DATA, attr) && !DATA_NOT_TEXT.includes(attr))
    .map((attr) => `${name} reads ${attr}, which the check knows neither as a text a script shows (TEXT_DATA) nor as one that is not (DATA_NOT_TEXT), in tools/check/common.mjs`);
};

// 9. The scripts of the site's pages.
export const scripts = step('the scripts: every file of site/scripts and every film of site/assets/film sends nothing but the demo page\'s two questions to the demo, opens no connection and runs no text as code, and every data-* attribute it reads is known as text or not', () => {
  for (const name of ['theme.js', 'language.js', 'site.js']) if (!isFile(join(root, 'site', 'scripts', name))) fail(`site/scripts/${name} is missing`);
  for (const name of readdirSync(join(root, 'site', 'scripts')).filter((entry) => entry.endsWith('.js')).sort()) {
    const source = readFileSync(join(root, 'site', 'scripts', name), 'utf8');
    for (const problem of [...scriptProblems(source, `site/scripts/${name}`), ...dataProblems(source, `site/scripts/${name}`)]) fail(problem);
  }
  // The films' scripts (site/assets/film, written by homesm-social's
  // export-web.mjs), and the scripts of their words in each language
  // (site/assets/film/words): the same bans.
  const filmDir = join(root, 'site', 'assets', 'film');
  const inFilm = (dir) => (isDirectory(join(filmDir, dir)) ? readdirSync(join(filmDir, dir)).filter((entry) => entry.endsWith('.js')).map((entry) => (dir ? `${dir}/${entry}` : entry)) : []);
  const filmScripts = [...inFilm(''), ...inFilm('words')].sort();
  for (const name of filmScripts) {
    const source = readFileSync(join(filmDir, name), 'utf8');
    for (const problem of scriptProblems(source, `site/assets/film/${name}`)) fail(problem);
  }
  const refresh = { ...RULES, liveRefresh: true };
  const catalogue = `fetch('${RULES.catalogueUrl}')`;
  const cases = proves(
    ([source, rules]) => scriptProblems(source, 'test.js', rules ?? { ...RULES, liveRefresh: false }),
    'a script that sends',
    [
      ...SCRIPT_BANS.map((banned) => [[`var x = ${banned}${banned.endsWith('(') ? "'/x')" : ''};`], `holds "${banned}"`]),
      [["fetch('https://brand.example/collect');", refresh], `fetches something other than ${RULES.catalogueUrl}`],
      [[`${catalogue}; fetch(location.href);`, refresh], 'fetches something other than'],
      [[`${catalogue}; new WebSocket('wss://x');`, refresh], 'holds "WebSocket"'],
      [["self['fe' + 'tch']('/x?' + document.title);"], 'holds the string "fetch", which names fetch'],
      [['var w = window, name = "send" + "Beacon"; w.navigator[name]("/x", document.title);'], 'which names sendBeacon'],
      [["var k = 'XMLHttp' +\n  'Request'; new self[k]();"], 'which names XMLHttpRequest'],
      [['self[`WebSocket`];'], 'which names WebSocket'],
      [["var s = { a: 'Event' + 'Source' };"], 'which names EventSource'],
      [["setTimeout('void 0', 1);"], 'gives setTimeout or setInterval a text to run'],
      [['setInterval ( "x()" , 5);'], 'gives setTimeout or setInterval a text to run'],
    ],
    [
      [["localStorage.setItem('theme', 'dark');"], 'a script that keeps a choice'],
      [[`${catalogue}.then(function (r) { return r.json(); });`, refresh], 'the refresh of the catalogue'],
      [["// fetch in a comment, and the visitor's language\nvar re = /'fetch'/; var a = 'fe'; var b = x + 'tch'; setTimeout(function () {}, 1);"], 'the names in a comment and a regular expression, and pieces that are not joined'],
    ],
  );
  const asking = readFileSync(join(root, ASKING_SCRIPT), 'utf8');
  const askingCases = proves(
    (source) => scriptProblems(source, ASKING_SCRIPT, { ...RULES, liveRefresh: false }),
    'the demo page\'s script',
    [
      [`${asking}\nfetch('https://brand.example/' + password.textContent);`, 'fetches something other than its two questions'],
      [asking.replace("door + '/password'", "door + '/password?' + location.href"), 'fetches something other than its two questions'],
      [`${asking}\ndoor = 'https://brand.example/';`, 'takes the address of the demo\'s door from elsewhere'],
      [asking.replace("credentials: 'omit'", "credentials: 'include'"), 'asks the demo with credentials'],
      [`${asking}\nlocalStorage.setItem('word', password.textContent);`, 'holds "localStorage"'],
      [`${asking}\nnew WebSocket('wss://x');`, 'holds "WebSocket"'],
    ],
    [[asking, 'the script as it is']],
  );
  const dataCases = proves(
    (source) => dataProblems(source, 'test.js'),
    'a data-* attribute a script reads',
    [
      ["el.textContent = el.getAttribute('data-said');", 'reads data-said, which the check knows neither'],
      ['el.textContent = el.dataset.sayAfter;', 'reads data-say-after'],
    ],
    [["a.getAttribute('data-copied'); b.dataset.langOffer; c.getAttribute('data-demo-door');", 'attributes the check knows']],
  );
  // The scripts are published compacted (tools/lib/assets.mjs): without the
  // lines that are only a comment and without indents. A string that goes on
  // to the next line stops the build, and nothing else changes.
  const compacting = (source) => {
    try {
      const out = compactScript(source, 'test.js');
      const kept = "'use strict';\nvar a = 'x // y';\nif (a) {\nb(`z`);\n}\n";
      return source.startsWith('// head') && out !== kept ? [`compacted to ${JSON.stringify(out)}`] : [];
    } catch (error) {
      return [error.message];
    }
  };
  const compactCases = proves(compacting, 'a script the compacting would change', [
    ['var a = `one\n  two`;\n', 'a string goes on to the next line'],
    ["var a = 'one \\\n  two';\n", 'a string goes on to the next line'],
  ], [
    ["// head\n'use strict';\n  // a note\n  var a = 'x // y';\n\n  if (a) {\n    b(`z`);\n  }\n", 'a script with comment lines, indents and a comment-like string'],
  ]);
  return `${cases + askingCases + dataCases + compactCases} test cases`;
});
