// Reads a document the build takes from another host: the marketplace
// catalogue and the release index. A source is an https address or a file,
// and holds plain JSON.
//
// What another host sends is a stranger's: the build follows no redirect,
// reads at most MAX_BYTES, and the readers of the catalogue and the release
// keep only values of the type and length they expect (MAX_TEXT).

import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { root } from './files.mjs';

export const TIMEOUT_MS = 5000;
export const MAX_BYTES = 4 * 1024 * 1024;
// The longest text a reader keeps from such a document, in characters.
export const MAX_TEXT = 1000;

export async function readSource(source, { timeout = TIMEOUT_MS, maxBytes = MAX_BYTES } = {}) {
  if (/^https?:\/\//i.test(source)) {
    const response = await fetch(source, { signal: AbortSignal.timeout(timeout), redirect: 'error', headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const said = Number(response.headers.get('content-length'));
    if (said > maxBytes) throw new Error(`it is ${said} bytes, more than ${maxBytes}`);
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > maxBytes) throw new Error(`it is more than ${maxBytes} bytes`);
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  const file = resolve(root, source);
  if (!existsSync(file)) throw new Error(`no file ${file}`);
  if (statSync(file).size > maxBytes) throw new Error(`${file} is more than ${maxBytes} bytes`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

// A text of a stranger's document: a string of at most MAX_TEXT characters,
// else undefined.
export const textOf = (value, max = MAX_TEXT) => (typeof value === 'string' && value.length <= max ? value : undefined);

// A time as an ISO 8601 string: from seconds since 1970, or as written.
export const isoTime = (value) => {
  const date = typeof value === 'number' ? new Date(value * 1000) : typeof value === 'string' && value.length <= 64 ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
};

// The reason a source failed, in a few words.
export const reason = (error) => {
  const cause = error?.cause?.code ?? error?.cause?.message;
  if (error?.name === 'TimeoutError') return `no answer in ${TIMEOUT_MS / 1000} s`;
  return cause ? `${error.message}: ${cause}` : error.message;
};
