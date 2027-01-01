// The site's own pages: page modules (site/pages/**/*.mjs), built for every
// language when they say so, and pages kept as HTML (site/pages/**/*.html),
// built in English. Also the data every page sees, and the ctx a page is
// rendered with.

import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, relative } from 'node:path';
import { inDocs, sectionOf } from './documents.mjs';
import { esc, isHtml } from './html.mjs';
import { readJson, readText, squeeze, toPosix, walk } from './files.mjs';
import { accentText, makeT } from './texts.mjs';

const require = createRequire(import.meta.url);

// The facts: every file site/data/<name>.json as data.<name> (a name with a
// dash also as camelCase: remote-access.json is data['remote-access'] and
// data.remoteAccess). catalogue.json and release.json are read by their own
// loaders. site.json must be there.
export function readData(dataDir) {
  const data = {};
  for (const file of walk(dataDir).filter((name) => name.endsWith('.json') && toPosix(relative(dataDir, name)) === basename(name))) {
    const name = basename(file, '.json');
    if (name === 'catalogue' || name === 'release') continue;
    data[name] = readJson(file);
    const camel = name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
    if (camel !== name) data[camel] = data[name];
  }
  const site = data.site;
  if (!site) throw new Error(`No ${join(dataDir, 'site.json')}: it holds the site's switches`);
  if (typeof site.origin !== 'string' || !/^https:\/\/[^/]+$/.test(site.origin)) throw new Error('site.json: origin is the site\'s address, such as https://home-sm.com, without a slash at its end');
  if (!['closed', 'open'].includes(site.index ?? 'closed')) throw new Error('site.json: index is "closed" or "open"');
  return data;
}

const isPath = (path) => typeof path === 'string' && /^\/([a-z0-9-]+\/)*$/.test(path);

// The page modules and the pages kept as HTML of a folder.
export function findPages(pagesDir) {
  const modules = [];
  const fragments = [];
  for (const file of walk(pagesDir)) {
    const rel = toPosix(relative(pagesDir, file));
    if (file.endsWith('.mjs')) modules.push(readModule(file, rel));
    else if (file.endsWith('.html')) fragments.push(readFragment(file, rel));
  }
  return { modules, fragments };
}

// A page module exports path, namespaces, localized, scripts (optional) and
// render(ctx), which returns { title, description, body, bodyClass }.
function readModule(file, rel) {
  const where = `site/pages/${rel}`;
  const module = require(file);
  if (!isPath(module.path)) throw new Error(`${where}: path is the page's English address, such as '/features/'`);
  const namespaces = module.namespaces ?? [];
  if (!Array.isArray(namespaces) || !namespaces.every((name) => typeof name === 'string' && /^[a-z0-9-]+$/.test(name))) throw new Error(`${where}: namespaces is a list of the text files it uses, such as ['home']`);
  if (typeof module.localized !== 'boolean') throw new Error(`${where}: localized is true (built in every language) or false (English only)`);
  const scripts = module.scripts ?? [];
  if (!Array.isArray(scripts) || !scripts.every((name) => typeof name === 'string')) throw new Error(`${where}: scripts is a list of file names in site/scripts`);
  if (typeof module.render !== 'function') throw new Error(`${where}: it exports render(ctx)`);
  return { rel, where, path: module.path, namespaces, localized: module.localized, scripts, render: module.render };
}

// A page kept as HTML starts with a comment that holds its title and
// description, and `script: <file>` when it runs a script of the scripts folder.
// Its body class is page-<its file name without .html> (page-install,
// page-company), so it can have a sheet of its own, and `class: <names>`
// when the comment gives more.
function readFragment(file, rel) {
  const text = readText(file);
  const head = /^<!--\n([\s\S]*?)\n-->\n/.exec(text);
  if (!head) throw new Error(`${rel}: a page starts with a comment that holds its title and description`);
  const meta = Object.fromEntries(head[1].split('\n').map((line) => [line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]));
  if (!meta.title || !meta.description) throw new Error(`${rel}: title and description are both needed`);
  const url = rel === 'index.html' ? '/' : rel === '404.html' ? '/404.html' : `/${rel.replace(/\.html$/, '')}/`;
  const bodyClass = [`page-${basename(rel, '.html')}`, meta.class].filter(Boolean).join(' ');
  return { rel, url, meta, bodyClass, body: text.slice(head[0].length) };
}

// The n-th code block (from 1) under a heading of running.md, after checking
// that the block holds `holds`: the words around a command on a page are
// fixed, so a block that moved in running.md fails the build instead of
// putting another command under them. Returns { code, lang }. `where` names
// the page in a message. Both the {{running:...}} mark of a page kept as HTML
// and ctx.running of a page module take a command so.
export function runningBlock({ running, md }, heading, n, holds, where) {
  const want = squeeze(String(holds ?? ''));
  if (typeof heading !== 'string' || !heading || !Number.isInteger(n) || n < 1 || !want) throw new Error(`${where}: a command of running.md is named by its heading, its place under it (1, 2, ...) and a text the block holds`);
  const section = sectionOf(running, heading);
  if (section === null) throw new Error(`${where}: running.md has no heading "${heading}"`);
  const blocks = md.parse(section, { rel: 'running.md' }).filter((token) => token.type === 'fence');
  if (!blocks[n - 1]) throw new Error(`${where}: running.md has no code block ${n} under "${heading}"`);
  if (!squeeze(blocks[n - 1].content).includes(want)) throw new Error(`${where}: code block ${n} under "${heading}" of running.md does not hold "${want}"`);
  return { code: blocks[n - 1].content, lang: blocks[n - 1].info.trim().split(/\s+/)[0] };
}

// The marks a page kept as HTML may use:
//   {{demo}}                          the live demo's address
//   {{running:<heading>:<n>:<text>}}  the n-th code block under that heading of running.md,
//                                     after checking that the block holds <text> (runningBlock)
//   {{running-code:<text>}}           <text> as code, after checking that running.md has it
export function markFiller({ running, md, codeBlock, demoUrl }) {
  const runningSqueezed = squeeze(running);
  return (text, file) =>
    text.replace(/\{\{([a-z-]+)(?::([^}]*))?\}\}/g, (mark, name, arg = '') => {
      if (name === 'demo') return demoUrl;
      if (name === 'running-code') {
        if (!runningSqueezed.includes(squeeze(arg))) throw new Error(`${file}: running.md does not have "${arg}"`);
        return `<code>${esc(arg)}</code>`;
      }
      if (name === 'running') {
        const parts = /^(.+?):(\d+):(.*)$/s.exec(arg);
        if (!parts || !squeeze(parts[3])) throw new Error(`${file}: ${mark} must be {{running:<heading>:<n>:<text the block holds>}}`);
        const block = runningBlock({ running, md }, parts[1], Number(parts[2]), parts[3], file);
        return inDocs(codeBlock(block.code, block.lang)).value;
      }
      throw new Error(`${file}: unknown mark ${mark}`);
    });
}

// Makes the ctx of each page in each language. `running` is the text of
// running.md with the Markdown renderer that reads it ({ running, md }).
export function contextMaker({ texts, locales, data, modules, assets, robots, standardScripts, scriptsDir, running, warn, read }) {
  const site = data.site;
  const localizedPaths = new Set(modules.filter((module) => module.localized).map((module) => module.path));
  // The address of a page in a language: under the language's folder when the
  // page is built in every language, else the English page.
  const addressIn = (locale, target) => {
    const [path, ...anchor] = target.split('#');
    const hash = anchor.length ? `#${anchor.join('#')}` : '';
    return locale.segment && localizedPaths.has(path) ? `/${locale.segment}${path}${hash}` : target;
  };
  // The offer of each live language in its own words (its sentence, its link
  // and its button), as a script site.js fetches when it shows one: on the
  // page they would weigh more than the list of languages itself.
  const offers = Object.fromEntries(
    locales.live.map((locale) => {
      const t = makeT({ texts, locale, english: locales.english, where: 'the offer of a language', read });
      return [locale.tag, [t('common.language.offer'), t('common.language.offerLink'), t('common.language.dismiss')]];
    }),
  );
  const offersScript = Buffer.from(`window.HomesmOffers = ${JSON.stringify(offers)};\n`);

  return ({ locale, path, url, localized, namespaces = [], where, pageScripts = [], fallback }) => {
    const t = makeT({ texts, locale, english: locales.english, namespaces, where, fallback, read });
    const alternates = localized ? locales.live.map((other) => ({ tag: other.tag, name: other.name, href: addressIn(other, path) })) : [];
    const outside = assets.assetsOf(url) !== '/assets/';
    const absolute = (address) => `${site.origin}${address}`;
    return {
      // intl: the tag Intl writes the language's numbers, dates and names
      // in ('en' for a pseudo-language); pseudo: whether it is one.
      locale: { tag: locale.tag, name: locale.name, dir: locale.dir, intl: locale.intl, pseudo: locale.pseudo === true },
      t,
      data,
      site,
      page: { path, url, localized },
      href: (target) => addressIn(locale, target),
      absolute,
      asset: assets.assetFor(url),
      hasAsset: assets.has,
      // The style sheets the page loads with this body class: the shared
      // one, then its own when it has one (site/assets/css/pages/<name>.css
      // for page-<name>).
      sheets: (bodyClass) => assets.sheetsFor(url, bodyClass),
      // The n-th code block under a heading of running.md, which must hold
      // mustHold; the build fails when it is missing or does not.
      running: (heading, n, mustHold) => runningBlock(running, heading, n, mustHold, where).code.replace(/\n$/, ''),
      alternates,
      // The head's hreflang links of a page in more than one live language:
      // every language, then x-default, the English page.
      hreflang: alternates.length > 1 ? [...alternates.map(({ tag, href }) => ({ tag, href })), { tag: 'x-default', href: alternates[0].href }] : [],
      languages: locales.live.map((other) => ({
        tag: other.tag,
        name: other.name,
        english: other.english,
        dir: other.dir,
        href: addressIn(other, localized ? path : '/'),
        current: other.tag === locale.tag,
      })),
      // The address of the script with the offers (site.js, data-lang-offer),
      // on a page in more than one live language.
      offers: alternates.length > 1 && !outside ? assets.add('offers.js', offersScript) : '',
      // A page's title with the site's name after it, as the language writes
      // it (common.site.title, "{page} · {product}").
      pageTitle: (page) => t('common.site.title', { page, product: 'HomeSM' }),
      number: (value, options) => new Intl.NumberFormat(locale.intl, options).format(value),
      // A pseudo-language writes its dates with English month names, accented
      // like its texts, so the check can tell them from a forgotten sentence.
      date: (value, options = { dateStyle: 'long' }) => {
        const text = new Intl.DateTimeFormat(locale.intl, { timeZone: 'UTC', ...options }).format(new Date(value));
        return locale.pseudo ? accentText(text) : text;
      },
      // Words joined as a list ("a, b and c"), accented like the dates.
      list: (items, { type = 'conjunction' } = {}) => {
        const text = new Intl.ListFormat(locale.intl, { type }).format(items);
        return locale.pseudo ? accentText(text) : text;
      },
      robots: robots(url),
      // The address of a script of site/scripts that the page does not load
      // itself, but a script of it fetches when needed (the first page names
      // many-homes.js in data-load-script and film-player.js in data-player).
      laterScript: (name) => assets.scriptFor(url, scriptFile(scriptsDir, name, where)),
      // The page outside the preview gate loads only the scripts it names.
      // language: language.js, on a page in more than one live language.
      scripts: {
        language: alternates.length > 1 && !outside ? assets.scriptFor(url, standardScripts.language) : '',
        blocking: outside ? [] : standardScripts.blocking.map((file) => assets.scriptFor(url, file)),
        deferred: [...(outside ? [] : standardScripts.deferred), ...pageScripts].map((file) => assets.scriptFor(url, file)),
      },
      warn,
    };
  };
}

// What a page module's render gives, held to its shape.
export function checkRendered(result, where) {
  if (!result || typeof result !== 'object') throw new Error(`${where}: render(ctx) returns { title, description, body, bodyClass }`);
  for (const name of ['title', 'description']) if (typeof result[name] !== 'string' || !result[name]) throw new Error(`${where}: render(ctx) gives no ${name}`);
  if (!isHtml(result.body)) throw new Error(`${where}: render(ctx)'s body is an html result (the html tag of tools/lib/html.mjs)`);
  return result;
}

export const scriptFile = (dir, name, where) => {
  const file = join(dir, name);
  if (!/^[a-z0-9-]+\.js$/.test(name) || !existsSync(file)) throw new Error(`${where}: no script named ${name} in ${dir}`);
  return file;
};
