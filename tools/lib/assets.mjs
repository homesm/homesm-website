// The site's files under hashed names: every file in site/assets, the style
// sheets made from site/assets/css, and the scripts pages load.
//
// A file is written as /assets/<name>.<first 10 hex of its sha256>.<ext>. A
// page outside the preview gate (edge.json) gets its own copy under
// <prefix>assets/, for /signed-in/ that is /signed-in/assets/, because
// /assets/ is behind the gate.
//
// The style sheets: the shared parts of site/assets/css, joined in the order
// of CSS_PARTS into /assets/site.<hash>.css, which every page loads; and each
// site/assets/css/pages/<name>.css as /assets/<name>.<hash>.css, which a page
// loads after the shared one when its body class holds page-<name>. A page's
// sheet that no page loads fails the build (unusedSheets).

import { existsSync, readFileSync } from 'node:fs';
import { basename, extname, join, relative } from 'node:path';
import { contentHash, readText, toPosix, walk, write } from './files.mjs';

// The parts of the shared style sheet, joined in this order.
export const CSS_PARTS = ['tokens.css', 'base.css', 'layout.css', 'components.css', 'art.css', 'docs.css'];
export const STYLE_SHEET = 'site.css';
const PAGE_SHEET = /^pages\/([a-z0-9-]+)\.css$/;

// A sheet loads nothing: no @import and no url().
const loadsNothing = (source, what) => {
  if (/@import/i.test(source) || /url\(/i.test(source)) throw new Error(`${what} loads another file (@import or url()); the site's style sheets load nothing`);
  return source;
};

// The style sheets of site/assets/css: the shared one (`css`, joined from
// CSS_PARTS) and one for each file of css/pages/ (`pages`, a Map of the page
// name to its sheet), each compacted. A part that is missing, or a file in
// css/ that is neither a part nor a page's sheet, fails the build, so nothing
// is left out without a word.
export function readStyles(cssDir) {
  const files = walk(cssDir).map((file) => toPosix(relative(cssDir, file)));
  for (const name of CSS_PARTS) if (!files.includes(name)) throw new Error(`The shared style sheet's part ${toPosix(join('site/assets/css', name))} is missing`);
  const pages = new Map();
  for (const name of files) {
    if (CSS_PARTS.includes(name)) continue;
    const page = PAGE_SHEET.exec(name)?.[1];
    if (!page) throw new Error(`site/assets/css/${name} is neither a part of the shared style sheet (${CSS_PARTS.join(', ')}) nor a page's sheet (pages/<name>.css, the name in a-z, 0-9 and -)`);
    if (`${page}.css` === STYLE_SHEET) throw new Error(`site/assets/css/${name}: a page's sheet is not named ${STYLE_SHEET}, the shared sheet's name`);
    pages.set(page, compactStyles(loadsNothing(readText(join(cssDir, name)).trim(), `site/assets/css/${name}`)));
  }
  const shared = CSS_PARTS.map((name) => readText(join(cssDir, name)).trim()).join('\n');
  return { css: compactStyles(loadsNothing(shared, 'The shared style sheet')), parts: CSS_PARTS, pages };
}

// The published style sheet without its comments and with each run of white
// space made one space, or none next to { } ; , : the parts in site/assets/css
// keep their comments for the people who read them. A quoted string that
// holds one of those characters, or the start of a comment, fails the build,
// so nothing inside a string can change.
export function compactStyles(css) {
  for (const quoted of css.replace(/\/\*[^]*?\*\//g, '').match(/"[^"\n]*"|'[^'\n]*'/g) ?? []) {
    if (/[{};,]|\/\*/.test(quoted)) throw new Error(`The style sheet holds the string ${quoted}, which the compacting would change`);
  }
  return css
    .replace(/\/\*[^]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim() + '\n';
}

// The published script without the lines that are only a comment, without
// each line's indent and without empty lines; the files in site/scripts keep
// them for the people who read them. A line that ends in a backslash, or
// holds an odd number of backticks, would carry a string over to the next
// line, where the compacting could change it: it fails the build.
export function compactScript(source, name) {
  source.split('\n').forEach((line, i) => {
    if (/\\\s*$/.test(line) || (line.match(/`/g) ?? []).length % 2 === 1) throw new Error(`site/scripts/${name}, line ${i + 1}: a string goes on to the next line, which the compacting would change`);
  });
  return source
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('//'))
    .join('\n') + '\n';
}

export function createAssets({ out, assetsDir, outsidePrefixes }) {
  const assetsOf = (url) => `${outsidePrefixes.find((prefix) => url.startsWith(prefix)) ?? '/'}assets/`;
  const written = new Set();
  const add = (name, content, folder = '/assets/') => {
    const ext = extname(name);
    const url = `${folder}${name.slice(0, name.length - ext.length)}.${contentHash(content)}${ext}`;
    if (!written.has(url)) write(join(out, url), content);
    written.add(url);
    return url;
  };
  // Every file of site/assets but the parts of the style sheets, and the
  // shared sheet. The pages' sheets are kept apart: a page's sheet is written
  // when a page loads it.
  const files = new Map(
    walk(assetsDir)
      .map((file) => [toPosix(relative(assetsDir, file)), file])
      .filter(([name]) => !name.startsWith('css/'))
      .map(([name, file]) => [name, readFileSync(file)]),
  );
  const styles = existsSync(join(assetsDir, 'css')) ? readStyles(join(assetsDir, 'css')) : { css: '', pages: new Map() };
  if (styles.css) files.set(STYLE_SHEET, Buffer.from(styles.css));
  for (const page of styles.pages.keys()) {
    if (files.has(`${page}.css`)) throw new Error(`site/assets/${page}.css and the sheet of the page ${page} would both be /assets/${page}.<hash>.css`);
  }
  for (const [name, content] of files) add(name, content);
  const usedSheets = new Set();

  return {
    add,
    assetsOf,
    has: (name) => files.has(name),
    // The address of an asset for the page at `url`; an error when there is none.
    assetFor: (url) => (name) => {
      if (!files.has(name)) throw new Error(`No asset named ${name} in ${assetsDir}`);
      return add(name, files.get(name), assetsOf(url));
    },
    // The style sheets of the page at `url` with this body class, in the
    // order the page loads them: the shared sheet, then the sheet of each
    // page-<name> its class holds that has one.
    sheetsFor: (url, bodyClass = '') => {
      const own = String(bodyClass)
        .split(/\s+/)
        .flatMap((name) => (name.startsWith('page-') && styles.pages.has(name.slice(5)) ? [name.slice(5)] : []));
      for (const page of own) usedSheets.add(page);
      return [
        ...(files.has(STYLE_SHEET) ? [add(STYLE_SHEET, files.get(STYLE_SHEET), assetsOf(url))] : []),
        ...[...new Set(own)].map((page) => add(`${page}.css`, Buffer.from(styles.pages.get(page)), assetsOf(url))),
      ];
    },
    // The pages' sheets that no page has loaded.
    unusedSheets: () => [...styles.pages.keys()].filter((page) => !usedSheets.has(page)),
    // The address of a script file for the page at `url`.
    scriptFor: (url, file) => {
      if (!existsSync(file)) throw new Error(`No script ${file}`);
      return add(basename(file), compactScript(readText(file), basename(file)), assetsOf(url));
    },
  };
}
