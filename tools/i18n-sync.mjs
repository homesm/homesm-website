#!/usr/bin/env node
// Keeps the translations of site/i18n in line with English (docs/languages.md,
// "Keeping languages in line"). The check (npm run check:texts) fails when a
// language lacks a text, has one English does not, or was translated from
// English that has been edited since; this tool says which texts, and
// confirms a language once it has been brought in line.
//
//   node tools/i18n-sync.mjs status [tag]   each language: texts, stale, missing, left in English
//   node tools/i18n-sync.mjs todo <tag>     what to translate: new, edited and missing texts, with their English
//   node tools/i18n-sync.mjs verify <tag>   the structure of one language only (keys, blanks, links, plural forms, lists)
//   node tools/i18n-sync.mjs stamp <tag>|all  record that the language is in line with the English as it is now
//
// `stamp` writes site/i18n/<tag>.lock.json (the hash of each English text the
// translation was made from). Run it only after reading every text `todo`
// lists and translating it: it is the statement "this language says what
// English says now". It refuses a language whose structure is wrong.

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './build.mjs';
import { readLocales } from './lib/texts.mjs';
import { flatTexts, hashOf, lockOf, lockPath, PLURAL_KEY, staleProblems, textsProblems } from './check/languages.mjs';
import { readJsonFile } from './check/common.mjs';

const i18n = join(root, 'site', 'i18n');
const english = flatTexts(join(i18n, 'en'));
const locales = readLocales(i18n).all.filter((locale) => locale.tag !== 'en');
const [command = 'status', target] = process.argv.slice(2);

const pick = (needed) => {
  if (!target) {
    if (needed) {
      console.error(`which language? one of: ${locales.map((locale) => locale.tag).join(', ')}${needed === 'all' ? ', all' : ''}`);
      process.exit(2);
    }
    return locales;
  }
  if (target === 'all' && needed !== true) return locales;
  const found = locales.find((locale) => locale.tag === target);
  if (!found) {
    console.error(`"${target}" is not a language of site/i18n/locales.json`);
    process.exit(2);
  }
  return [found];
};

const lockFileOf = (tag) => (existsSync(lockPath(i18n, tag)) ? readJsonFile(lockPath(i18n, tag)) : null);
const textsOf = (tag) => flatTexts(join(i18n, tag));
const clip = (value) => (Array.isArray(value) ? JSON.stringify(value) : String(value)).replace(/\s+/g, ' ');

// The texts of English that a language has to translate: those it lacks (for a
// plural text, none of its forms), those English has edited since the lock,
// and those the lock does not know.
const todoOf = (locale) => {
  const texts = textsOf(locale.tag);
  const lock = lockFileOf(locale.tag) ?? {};
  const out = [];
  for (const [key, value] of english) {
    const plural = PLURAL_KEY.exec(key);
    const has = texts.has(key) || (plural && [...texts.keys()].some((name) => name.startsWith(`${plural[1]}_`)));
    if (!has) out.push({ key, why: 'missing', english: value });
    else if (!(key in lock)) out.push({ key, why: 'not stamped', english: value });
    else if (lock[key] !== hashOf(value)) out.push({ key, why: 'edited in English', english: value });
  }
  return out;
};

if (command === 'status') {
  for (const locale of pick(false)) {
    const texts = textsOf(locale.tag);
    const todo = texts.size ? todoOf(locale) : [...english].map(([key, value]) => ({ key, why: 'missing', english: value }));
    const same = [...english].filter(([key, value]) => typeof value === 'string' && value.replace(/\{[A-Za-z0-9_]+\}/g, '').trim().split(/\s+/).length >= 4 && texts.get(key) === value).length;
    const count = (why) => todo.filter((item) => item.why === why).length;
    console.log(`${locale.tag.padEnd(8)} ${locale.status.padEnd(8)} ${String(texts.size).padStart(5)} texts  missing ${count('missing')}  edited in English ${count('edited in English')}  not stamped ${count('not stamped')}  left in English ${same}`);
  }
} else if (command === 'todo') {
  const [locale] = pick('one');
  const todo = todoOf(locale);
  if (!todo.length) console.log(`${locale.tag}: in line with English, nothing to translate`);
  for (const item of todo) console.log(`${item.key}  [${item.why}]\n    ${clip(item.english)}`);
} else if (command === 'verify') {
  const [locale] = pick('one');
  const found = textsProblems({ english, texts: textsOf(locale.tag), locale });
  for (const problem of found) console.error(problem);
  if (found.length) {
    console.error(`\n${locale.tag}: ${found.length} problem${found.length === 1 ? '' : 's'}`);
    process.exit(1);
  }
  console.log(`${locale.tag}: every text of English, with its blanks, marked links, plural forms and lists`);
} else if (command === 'stamp') {
  for (const locale of pick('all')) {
    const texts = textsOf(locale.tag);
    const found = textsProblems({ english, texts, locale });
    if (found.length) {
      for (const problem of found) console.error(problem);
      console.error(`\n${locale.tag}: not stamped, ${found.length} problem${found.length === 1 ? '' : 's'}`);
      process.exitCode = 1;
      continue;
    }
    writeFileSync(lockPath(i18n, locale.tag), `${JSON.stringify(lockOf(english), null, 1)}\n`);
    const left = staleProblems({ english, texts, lock: readJsonFile(lockPath(i18n, locale.tag)), tag: locale.tag });
    console.log(`${locale.tag}: stamped, ${english.size} texts${left.length ? ` (${left.length} problems remain)` : ''}`);
  }
} else {
  console.error('node tools/i18n-sync.mjs status [tag] | todo <tag> | verify <tag> | stamp <tag>|all');
  process.exit(2);
}
