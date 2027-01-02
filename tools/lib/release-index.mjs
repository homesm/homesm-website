// The release index, read when the site is built (requirements 8.5).
//
// The source is HOMESM_RELEASE (an address or a file) or else site.json's
// release_index, the list of stable releases homes read. When it cannot be
// read, or with HOMESM_WEBSITE_OFFLINE=1, the build uses
// site/data/release.json and prints one line saying so. Pages get
//
//   ctx.data.release = { version, released, made, notes, files: [{ platform, name,
//                        url, size, sha512 }], source: 'live' | 'copy' }
//
// or undefined when neither can be read. `released` is an ISO 8601 time. A
// file whose url is null (a release that is built and not yet published)
// stays, with url null, so a page can show its name and size; it is never a
// link. Whether a release is public is site.json's release.published, not this.
// The list's `changes`, what is new as plain text for the app, is passed over:
// the release's page on GitHub (`notes`) has it.
//
// A release whose version is not a version (VERSION) is not used: the build
// takes the copy. A file whose address is not one of HomeSM's releases on
// GitHub (RELEASE_FILES), or whose values are of the wrong type, is left out, and the
// build says which and why.

import { existsSync } from 'node:fs';
import { join, posix } from 'node:path';
import { readJson } from './files.mjs';
import { VERSION } from './releases.mjs';
import { isoTime, readSource, reason, textOf } from './remote.mjs';

// Where every file of a release is, and the page of every release.
export const RELEASE_FILES = 'https://github.com/homesm/homesm/releases/download/';
export const RELEASE_PAGES = 'https://github.com/homesm/homesm/releases/tag/';

// The address as a browser would open it: `..` in it is walked before it is
// compared, so it cannot lead to another repository.
const isUnder = (place, url) => {
  if (textOf(url, 2000) === undefined || /[\s"'<>\\?#]/.test(url)) return false;
  try {
    return url.startsWith(place) && new URL(url).href.startsWith(place);
  } catch {
    return false;
  }
};

const fileName = (file) => {
  if (typeof file.name === 'string' && file.name) return file.name;
  try {
    return posix.basename(new URL(file.url).pathname);
  } catch {
    return '';
  }
};

// One file as the pages use it, or the reason it is left out.
const fileOf = (file) => {
  if (!file || typeof file !== 'object' || Array.isArray(file)) return { why: 'it is not an object' };
  if (file.url !== null && !isUnder(RELEASE_FILES, file.url)) return { why: `its address is not one on ${RELEASE_FILES}` };
  if (file.platform !== undefined && textOf(file.platform, 64) === undefined) return { why: 'its platform is not a short text' };
  if (file.name !== undefined && file.name !== null && (textOf(file.name, 200) === undefined || /[/\\]/.test(file.name))) return { why: 'its name is not a file name' };
  if (file.size !== undefined && file.size !== null && !(Number.isSafeInteger(file.size) && file.size >= 0)) return { why: 'its size is not a number of bytes' };
  return {
    file: {
      platform: file.platform ?? '',
      name: fileName(file),
      url: file.url,
      size: file.size ?? null,
      sha512: typeof file.sha512 === 'string' && /^[0-9a-f]{128}$/.test(file.sha512) ? file.sha512 : '',
    },
  };
};

// The release as the pages use it: the channel document, or a copy already
// in this form; `left` says which files are left out and why.
export function normalizeRelease(release) {
  if (!release || typeof release.version !== 'string' || !Array.isArray(release.files)) throw new Error('it holds no version with its files');
  if (!VERSION.test(release.version)) throw new Error(`its version "${release.version.slice(0, 64)}" is not a version`);
  const files = [];
  const left = [];
  release.files.forEach((raw, i) => {
    // An entry that is not a file of a release at all (no address and no
    // null for one not yet published) is not one to speak of.
    if (!raw || (typeof raw.url !== 'string' && raw.url !== null)) return;
    const { file, why } = fileOf(raw);
    if (file) files.push(file);
    else left.push(`the file ${i + 1}${typeof raw.platform === 'string' ? ` (${raw.platform.slice(0, 64)})` : ''} is left out: ${why}`);
  });
  return {
    version: release.version,
    released: isoTime(release.released),
    // When the release's files were built (the channel document's made).
    made: isoTime(release.made),
    // The release's own page on GitHub, with its notes and its files.
    notes: isUnder(RELEASE_PAGES, release.notes) ? release.notes : '',
    files,
    left,
  };
}

export function releaseFromCopy(dataDir, log = () => {}) {
  const file = join(dataDir, 'release.json');
  if (!existsSync(file)) return undefined;
  const { left, ...release } = normalizeRelease(readJson(file));
  for (const line of left) log(`The release index's copy: ${line}`);
  return { ...release, source: 'copy' };
}

export async function loadRelease({ dataDir, url, env = process.env, log = console.log }) {
  const source = env.HOMESM_RELEASE || url;
  const fallback = (why) => {
    const copy = releaseFromCopy(dataDir, log);
    log(`The release index: ${why}; ${copy ? `the build uses the copy site/data/release.json (${copy.version})` : 'there is no copy at site/data/release.json either, so no release is shown'}`);
    return copy;
  };
  if (env.HOMESM_WEBSITE_OFFLINE === '1') return fallback('offline (HOMESM_WEBSITE_OFFLINE=1)');
  if (!source) return fallback('no address (site.json release_index or HOMESM_RELEASE)');
  let read;
  try {
    read = normalizeRelease(await readSource(source));
  } catch (error) {
    return fallback(`${source} could not be read (${reason(error)})`);
  }
  const { left, ...release } = read;
  for (const line of left) log(`Warning: the release index: ${line}`);
  return { ...release, source: 'live' };
}
