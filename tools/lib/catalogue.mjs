// The marketplace catalogue, read when the site is built (requirements 8.4).
//
// The source is HOMESM_CATALOGUE (an address or a file) or else
// site.json's marketplace.catalogueUrl. When it cannot be read, or with
// HOMESM_WEBSITE_OFFLINE=1, the build uses site/data/catalogue.json, the last
// copy kept in the repository, and prints one line saying so. Pages get
//
//   ctx.data.catalogue = { issued, items: [{ id, name, summary, kind, level,
//                          author, version, languages }], source: 'live' | 'copy' }
//
// or undefined when neither the source nor the copy can be read. An item of a
// kind the site has no text for (facts.catalogue.kinds), or with a value of
// the wrong type or too long, is left out, and the build says which and why;
// it never stops the build.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readJson, root } from './files.mjs';
import { isoTime, readSource, reason, textOf } from './remote.mjs';

// The kinds the site has a name for, in English's facts.json.
export const KINDS = Object.keys(readJson(join(root, 'site', 'i18n', 'en', 'facts.json')).catalogue?.kinds ?? {});
export const LEVELS = ['official', 'community'];
const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

// One item as the pages use it, or the reason it is left out.
const itemOf = (item, kinds) => {
  if (!isObject(item)) return { why: 'it is not an object' };
  const manifest = item.manifest ?? item;
  if (!isObject(manifest)) return { why: 'its manifest is not an object' };
  // A field: the first of the values given that is there, which must be a
  // text of at most `max` characters.
  const field = (name, max, ...values) => {
    const value = values.find((one) => one !== undefined && one !== null);
    if (value === undefined) return { value: '' };
    const text = textOf(value, max);
    return text === undefined ? { why: `its ${name} is not a text of at most ${max} characters` } : { value: text };
  };
  const id = field('id', 100, manifest.id, item.id);
  const name = field('name', 200, manifest.name, item.name);
  const summary = field('summary', 1000, item.summary, manifest.summary);
  const kind = field('kind', 100, manifest.item, item.kind);
  const level = field('level', 20, item.level);
  const author = field('author', 200, typeof item.author === 'string' ? item.author : (item.author?.name ?? item.author?.login), manifest.publisher?.name);
  const version = field('version', 64, item.versions?.[0]?.version, manifest.version, item.version);
  const fields = { id, name, summary, kind, level, author, version };
  const wrong = Object.values(fields).find((one) => one.why);
  if (wrong) return { why: wrong.why };
  if (!id.value || !name.value) return { why: 'it has no id or no name' };
  if (!kinds.includes(kind.value)) return { why: `its kind "${kind.value}" is not one the site has a name for (facts.catalogue.kinds: ${kinds.join(', ')})` };
  if (level.value && !LEVELS.includes(level.value)) return { why: `its level "${level.value}" is not ${LEVELS.join(' or ')}` };
  const languages = item.languages ?? manifest.languages ?? [];
  if (!Array.isArray(languages) || !languages.every((tag) => typeof tag === 'string' && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,3}$/.test(tag))) return { why: 'its languages are not a list of language tags' };
  return {
    item: { id: id.value, name: name.value, summary: summary.value, kind: kind.value, level: level.value || 'community', author: author.value, version: version.value, languages },
  };
};

// The catalogue as the pages use it: the plain catalogue, or a copy already
// in this form. Withdrawn items are left out without a word; `left` says
// which other items are left out and why.
export function normalizeCatalogue(catalogue, { kinds = KINDS } = {}) {
  if (!isObject(catalogue) || !Array.isArray(catalogue.items)) throw new Error('it holds no list of items');
  const withdrawn = new Set((Array.isArray(catalogue.withdrawn) ? catalogue.withdrawn : []).map((entry) => (typeof entry === 'string' ? entry : entry?.id)));
  const items = [];
  const left = [];
  catalogue.items.forEach((raw, i) => {
    const { item, why } = itemOf(raw, kinds);
    if (item && withdrawn.has(item.id)) return;
    if (item) items.push(item);
    else left.push(`the item ${i + 1}${typeof raw?.manifest?.id === 'string' ? ` (${raw.manifest.id.slice(0, 100)})` : ''} is left out: ${why}`);
  });
  return { issued: isoTime(catalogue.issued), items, left };
}

// The copy in the repository, or undefined when there is none.
export function catalogueFromCopy(dataDir, log = () => {}) {
  const file = join(dataDir, 'catalogue.json');
  if (!existsSync(file)) return undefined;
  const { left, ...catalogue } = normalizeCatalogue(readJson(file));
  for (const line of left) log(`The marketplace catalogue's copy: ${line}`);
  return { ...catalogue, source: 'copy' };
}

export async function loadCatalogue({ dataDir, url, env = process.env, log = console.log }) {
  const source = env.HOMESM_CATALOGUE || url;
  const fallback = (why) => {
    const copy = catalogueFromCopy(dataDir, log);
    log(`The marketplace catalogue: ${why}; ${copy ? `the build uses the copy site/data/catalogue.json (${copy.items.length} items)` : 'there is no copy at site/data/catalogue.json either, so the list is empty'}`);
    return copy;
  };
  if (env.HOMESM_WEBSITE_OFFLINE === '1') return fallback('offline (HOMESM_WEBSITE_OFFLINE=1)');
  if (!source) return fallback('no address (site.json marketplace.catalogueUrl or HOMESM_CATALOGUE)');
  let read;
  try {
    read = normalizeCatalogue(await readSource(source));
  } catch (error) {
    return fallback(`${source} could not be read (${reason(error)})`);
  }
  const { left, ...catalogue } = read;
  for (const line of left) log(`Warning: the marketplace catalogue: ${line}`);
  return { ...catalogue, source: 'live' };
}
