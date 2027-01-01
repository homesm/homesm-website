// The download page's own pieces (site/pages/download.mjs):
//
//   releaseFile(ctx, row) a platform's file of the release (ctx.data.release),
//                         with its name and size before it has an address
//   megabytes(ctx, bytes) a size in megabytes, in the page's language
//   code(text)            a name, a command or a file name as code
//   marked(text)          a step with its addresses and .exe files as code
//
// A text whose blanks hold markup is read with ctx.t.html.

import { html } from '../../../tools/lib/html.mjs';

export const code = (text) => html`<code translate="no">${text}</code>`;

// A web address, the ?panel switch and a program's .exe in a step, as code.
// An address runs to the next space, with or without a slash at its end,
// and a full stop or a comma after it is the sentence's. In another language
// the address stays as it is written, so it is found there too; one written
// into a text of a pseudo-language is accented and stays text, one filled
// into its blank ({address}) is code.
const IN_STEP = /(https?:\/\/\S+?(?=[.,;:!?)]*(?:\s|$))|\?panel\b|\b[\w-]+\.exe\b)/;
export const marked = (text) => html`${String(text).split(IN_STEP).map((piece, i) => (i % 2 ? code(piece) : piece))}`;

// { name, size, url, sha512 } of a platform's file, or null when it has
// none. The name is the release's, else the row's pattern with the version.
// A file that is built and not yet published has its name and size, and its
// url is null.
export function releaseFile(ctx, row) {
  const release = ctx.data.release;
  if (!release || !row.file) return null;
  const listed = release.files.find((file) => file.platform === row.releasePlatform);
  return {
    name: listed?.name || row.file.replaceAll('{version}', release.version),
    size: listed?.size ?? null,
    url: listed?.url ?? null,
    sha512: listed?.sha512 || '',
  };
}

// A size in megabytes in the page's language, with one decimal unless told
// otherwise. It is never translated, and it is isolated, so that a page
// written right to left keeps the number before its unit; the number and
// the unit stay on one line.
export const megabytes = (ctx, bytes, digits = 1) =>
  html`<bdi translate="no">${ctx.number(bytes / 1e6, { style: 'unit', unit: 'megabyte', minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(/ /g, ' ')}</bdi>`;
