#!/usr/bin/env node
// Builds the site into dist/: the page modules of site/pages in every live
// language, the pages kept as HTML there, the main project's documents
// rendered from Markdown, the release notes of site/releases.md under
// /releases/, the files of site/assets, the shared style sheet and each page's
// own sheet under names that carry a hash of their content, the scripts, and
// robots.txt. Its parts are in tools/lib/.
//
//   HOMESM_DOCS             the main project's docs folder (default ../homesm/docs,
//                           else the public stand-in tests/fixture/docs)
//   HOMESM_SOURCE_URL       the web address of the main repository. When it is set,
//                           a link from a document to a file that is not on this
//                           site points there, as <address>/blob/main/<path>; when
//                           it is not, the file is shown as a plain path.
//   HOMESM_CATALOGUE        the marketplace catalogue: an address or a file
//                           (default site.json's marketplace.catalogueUrl)
//   HOMESM_RELEASE          the release index: an address or a file
//                           (default site.json's release_index)
//   HOMESM_WEBSITE_OFFLINE  1: read neither, use the copies in site/data
//   HOMESM_WEBSITE_PSEUDO   1: also build the pseudo-languages en-XA and ar-XB
//   HOMESM_WEBSITE_DRAFTS   1: also build the draft languages, unlinked
//   HOMESM_WEBSITE_DEMO     the address of a demo that is open, in place of
//                           site.json's: one on this machine, to try the site
//                           with it (tools/lib/demo.mjs)
//
// Offline, pseudo and drafts are also flags: node tools/build.mjs --offline --pseudo --drafts

import { readFileSync, rmSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { layout } from '../site/components/layout.mjs';
import { createAssets } from './lib/assets.mjs';
import { catalogueFromCopy, loadCatalogue } from './lib/catalogue.mjs';
import { demoSettings } from './lib/demo.mjs';
import { docsFolder, readDocuments } from './lib/documents.mjs';
import { readJson, readText, root, toPosix, write } from './lib/files.mjs';
import { raw } from './lib/html.mjs';
import { checkRendered, contextMaker, findPages, markFiller, readData, scriptFile } from './lib/pages.mjs';
import { loadRelease, releaseFromCopy } from './lib/release-index.mjs';
import { readReleases, releasePages } from './lib/releases.mjs';
import { INDEX_WORDS, NOINDEX_WORDS, llmsText, openRobots, robotsFor, sitemap } from './lib/search.mjs';
import { createTexts, readLocales } from './lib/texts.mjs';

export { root };
export { docsFolder, STAND_IN_DOCS } from './lib/documents.mjs';
export { isServiceHost, SERVICE_HOSTS } from './lib/hosts.mjs';
export { compareVersions, readReleases, RELEASE_PARTS, SERVER_PROGRAMS, VERSION } from './lib/releases.mjs';

// The one address on another host that the pages kept as HTML link to, as {{demo}}.
export const DEMO_URL = readJson(join(root, 'site', 'data', 'site.json')).demo.url;

// The scripts every page behind the preview gate loads: theme.js in the head,
// before the page is drawn, and site.js after it is read; and language.js, in
// the head of the pages that exist in several languages.
const SITE_SCRIPTS = join(root, 'site', 'scripts');
const STANDARD_SCRIPTS = { blocking: [join(SITE_SCRIPTS, 'theme.js')], deferred: [join(SITE_SCRIPTS, 'site.js')], language: join(SITE_SCRIPTS, 'language.js') };

export function build({
  docs,
  pages: pagesDir = join(root, 'site', 'pages'),
  assets: assetsDir = join(root, 'site', 'assets'),
  scripts: scriptsDir = SITE_SCRIPTS,
  releases: releasesFile = join(root, 'site', 'releases.md'),
  i18n: i18nDir = join(root, 'site', 'i18n'),
  data: dataDir = join(root, 'site', 'data'),
  out = join(root, 'dist'),
  sourceUrl = '',
  pseudo = false,
  drafts = false,
  catalogue,
  release,
  // Switches that replace those of site.json for this build, such as
  // { index: 'open' }; the check builds the site so.
  settings = {},
  log = console.log,
  // Told of the key of each text a page reads (the check's list of the texts
  // no page reads).
  read = () => {},
} = {}) {
  const headers = JSON.parse(readFileSync(join(root, 'headers.json'), 'utf8'));
  // What stays outside the preview gate (edge.json). A page there must work
  // for a person the gate would stop, so the files it loads are kept under its
  // own address and not under /assets/, which is behind the gate.
  const edge = JSON.parse(readFileSync(join(root, 'edge.json'), 'utf8'));
  const outsidePrefixes = (edge.previewGate?.outside ?? []).flatMap((entry) => (entry.prefix ? [entry.prefix] : []));

  const data = readData(dataDir);
  data.catalogue = catalogue ?? catalogueFromCopy(dataDir, log);
  data.release = release ?? releaseFromCopy(dataDir, log);
  const site = mergeSettings(data.site, settings);
  data.site = site;
  if (!['closed', 'open'].includes(site.index ?? 'closed')) throw new Error('site.json: index is "closed" or "open"');
  const index = site.index ?? 'closed';
  // While index is closed every response says noindex too (headers.json).
  if (index === 'closed' && headers.headers['X-Robots-Tag'] !== NOINDEX_WORDS) throw new Error(`headers.json: while site.json's index is closed, X-Robots-Tag is "${NOINDEX_WORDS}"`);
  // What each page says to search engines (tools/lib/search.mjs).
  const robots = robotsFor({ index, outsidePrefixes });
  const indexable = [];

  const locales = readLocales(i18nDir, { pseudo, drafts });
  const texts = createTexts(i18nDir, locales.english);

  rmSync(out, { recursive: true, force: true });
  const assets = createAssets({ out, assetsDir, outsidePrefixes });
  const documents = readDocuments({ docs, sourceUrl, addAsset: assets.add, integrations: data.integrations });
  const { modules, fragments } = findPages(pagesDir);

  const warnings = new Set();
  const warn = (message) => warnings.add(message);
  // running.md, from which a page takes its commands (ctx.running, and the
  // marks of a page kept as HTML).
  const running = documents.pageByRel.get('running.md')?.source ?? '';
  const contextFor = contextMaker({ texts, locales, data, modules, assets, robots, standardScripts: STANDARD_SCRIPTS, scriptsDir, running: { running, md: documents.md }, warn, read });

  // Writes the page of one address; two pages never share an address.
  const emitted = new Map();
  const emit = (url, from, page) => {
    if (emitted.has(url)) throw new Error(`${from} and ${emitted.get(url)} would both be the page ${url}`);
    emitted.set(url, from);
    write(join(out, url.endsWith('/') ? `${url}index.html` : url), page);
  };
  // Notes a page for the sitemap when search engines may index it, and for
  // llms.txt when it is English.
  const listed = (ctx, { title, description }) => {
    if (robots(ctx.page.url) === INDEX_WORDS) indexable.push({ url: ctx.page.url, alternates: ctx.hreflang, english: ctx.page.url === ctx.page.path, title, description });
  };
  const english = locales.english;
  // An English page that is not a page module: a page kept as HTML, a
  // document, a page of the release notes.
  const englishPage = (url, from, { title, description, body, bodyClass, skipTo, pageScripts }) => {
    const where = `the page ${url} (${from})`;
    const ctx = contextFor({ locale: english, path: url, url, localized: false, where, pageScripts });
    emit(url, from, placed(where, () => layout(ctx, { title, description, body, bodyClass, skipTo })));
    listed(ctx, { title, description });
  };

  // The page modules, in every language that is built; English only for a
  // page that is not localized.
  let modulePages = 0;
  for (const locale of locales.built) {
    for (const module of modules) {
      if (!module.localized && locale !== english) continue;
      const url = locale.segment ? `/${locale.segment}${module.path}` : module.path;
      const where = `the page ${module.path} (${module.where})${locale === english ? '' : ` in ${locale.tag}`}`;
      const fellBack = [];
      const ctx = contextFor({
        locale,
        path: module.path,
        url,
        localized: module.localized,
        namespaces: module.namespaces,
        where,
        pageScripts: module.scripts.map((name) => scriptFile(scriptsDir, name, module.where)),
        fallback: (key) => fellBack.push(key),
      });
      const rendered = placed(where, () => checkRendered(module.render(ctx), where));
      emit(url, module.where, placed(where, () => layout(ctx, rendered)));
      listed(ctx, rendered);
      if (fellBack.length) warn(`${where}: ${fellBack.length} texts of the draft language ${locale.tag} are English (first: ${fellBack[0]})`);
      modulePages++;
    }
  }

  // The pages kept as HTML, in English.
  const fill = markFiller({ running, md: documents.md, codeBlock: documents.codeBlock, demoUrl: site.demo.url });
  for (const fragment of fragments) {
    const pageScripts = fragment.meta.script ? [scriptFile(scriptsDir, fragment.meta.script, fragment.rel)] : [];
    englishPage(fragment.url, `site/pages/${fragment.rel}`, {
      title: fragment.meta.title,
      description: fragment.meta.description,
      body: raw(fill(fragment.body, fragment.rel)),
      bodyClass: fragment.bodyClass,
      pageScripts,
    });
  }

  // The documents.
  for (const page of documents.pages) {
    englishPage(page.url, `docs/${page.rel}`, {
      title: page.rel === 'README.md' ? 'HomeSM docs' : `${page.title} · HomeSM docs`,
      description: page.rel === 'README.md' ? 'The design of HomeSM, its contracts, how it is built and how it is run.' : `${page.title}: a page of the HomeSM documents.`,
      body: documents.docBody(page),
      bodyClass: 'docs',
      skipTo: '_doc',
    });
  }

  // The release notes: /releases/, a page for each version of HomeSM, and the
  // page of the servers' programs, each made from site/releases.md.
  const releasesName = toPosix(relative(root, releasesFile));
  const notes = readReleases(releasesFile, releasesName);
  const notesPages = releasePages(notes, (text) => documents.renderNotes(text, releasesName), data.release);
  for (const page of notesPages) {
    englishPage(page.url, releasesName, { title: page.title, description: page.description, body: raw(`<div class="wrap prose">\n${page.body}\n</div>`), bodyClass: 'releases' });
  }

  // A page's style sheet that no page loads is a sheet for a page that is
  // gone, or a body class that is wrong.
  const unused = assets.unusedSheets();
  if (unused.length) throw new Error(`${unused.map((name) => `site/assets/css/pages/${name}.css`).join(', ')}: no page loads ${unused.length === 1 ? 'it' : 'them'}; a page loads the sheet of each page-<name> its body class holds`);

  // robots.txt: while index is closed, site/robots.txt as it is, the text
  // every host of the project answers with; when it is open, the open text,
  // sitemap.xml and llms.txt.
  if (index === 'open') {
    write(join(out, 'robots.txt'), openRobots(site.origin));
    indexable.sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));
    write(join(out, 'sitemap.xml'), sitemap(site.origin, indexable));
    write(join(out, 'llms.txt'), llmsText({ site, release: data.release, entries: indexable.filter((entry) => entry.english), languages: locales.live.length }));
  } else write(join(out, 'robots.txt'), readText(join(root, 'site', 'robots.txt')));

  const languages = locales.built.map((locale) => locale.tag);
  log(`Built ${modulePages} pages from page modules in ${languages.length} language${languages.length === 1 ? '' : 's'} (${languages.join(', ')}), ${fragments.length} pages kept as HTML, ${notesPages.length} pages of release notes and ${documents.pages.length} documents into ${out}`);
  if (documents.leftOut.length || documents.leftOutPages.length) log(`Left out of the documents: ${[...documents.leftOut.map((name) => `${name}/`), ...documents.leftOutPages].join(', ')}`);
  for (const message of warnings) log(`Warning: ${message}`);
  return {
    docPages: documents.pages.length,
    sitePages: fragments.length + modulePages,
    modulePages,
    releasePages: notesPages.length,
    leftOut: documents.leftOut,
    leftOutPages: documents.leftOutPages,
    notes,
    languages,
    index,
    warnings: [...warnings],
  };
}

// Runs what makes a page, and names the page in the message of an error that
// does not name it yet; the error keeps its stack.
const placed = (where, make) => {
  try {
    return make();
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith(where)) error.message = `${where}: ${error.message}`;
    throw error;
  }
};

// Whether an error is one of the build's own messages, which say what is
// wrong and where: a plain Error without a system code. Anything else (a slip
// in a page module, a file that cannot be read) is printed with its stack.
export const isOwnError = (error) => error?.constructor === Error && !error.code;
// What the build prints when it fails: the message, and for an error that is
// not its own the stack's places (file and line).
export const failureLines = (error) => [`Build failed: ${error?.message ?? error}`, ...(isOwnError(error) ? [] : String(error?.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line)))];

// site.json with some switches replaced: objects are merged, anything else replaced.
const mergeSettings = (base, over) => {
  const out = { ...base };
  for (const [key, value] of Object.entries(over ?? {})) {
    out[key] = value && typeof value === 'object' && !Array.isArray(value) && base?.[key] && typeof base[key] === 'object' ? mergeSettings(base[key], value) : value;
  }
  return out;
};

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const flags = new Set(process.argv.slice(2));
    for (const flag of flags) if (!['--offline', '--pseudo', '--drafts'].includes(flag)) throw new Error(`unknown flag ${flag}: the flags are --offline, --pseudo and --drafts`);
    const env = { ...process.env };
    if (flags.has('--offline')) env.HOMESM_WEBSITE_OFFLINE = '1';
    if (flags.has('--pseudo')) env.HOMESM_WEBSITE_PSEUDO = '1';
    if (flags.has('--drafts')) env.HOMESM_WEBSITE_DRAFTS = '1';
    const dataDir = join(root, 'site', 'data');
    const site = readJson(join(dataDir, 'site.json'));
    const catalogue = await loadCatalogue({ dataDir, url: site.marketplace?.catalogueUrl, env });
    const release = await loadRelease({ dataDir, url: site.release_index, env });
    const docs = docsFolder(env);
    if (docs.note) console.log(docs.note);
    build({
      docs: docs.dir,
      sourceUrl: env.HOMESM_SOURCE_URL ?? '',
      pseudo: env.HOMESM_WEBSITE_PSEUDO === '1',
      drafts: env.HOMESM_WEBSITE_DRAFTS === '1',
      catalogue,
      release,
      settings: demoSettings(env),
    });
  } catch (error) {
    console.error(failureLines(error).join('\n'));
    process.exit(1);
  }
}
