#!/usr/bin/env node
// Proves that the built site keeps its promises (requirements section 9).
// tools/check.sh runs it after the build; it reads dist/, headers.json,
// edge.json and site/, builds the site three times more into temporary
// folders (with the pseudo-languages, with index open, and with every
// language of locales.json live), runs the script of the
// page /signed-in/ against a stand-in for the browser, and starts the preview
// server. It exits 1 and lists every problem if there is one. Every rule is
// first shown to catch what it must, on test pages made for it.
//
// This file is the list of the steps, in their order; the rules and the
// steps are in tools/check/, one file per subject.
//
//   HOMESM_WEBSITE_PORTS  the ports the preview server may take for the check,
//                         as first-last (default 19310-19319)
//   HOMESM_VERSION        the version of HomeSM that must have its release
//                         notes; unless given, the version the Cargo.toml
//                         beside the documents names (<HOMESM_DOCS>/../Cargo.toml)
//   HOMESM_DOCS           the main project's docs folder (default ../homesm/docs)

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, root } from './build.mjs';
import { findPages } from './lib/pages.mjs';
import { readLocales } from './lib/texts.mjs';
import * as basics from './check/build.mjs';
import { dist, docsDir, isFile, problems, readSite, runStep } from './check/common.mjs';
import * as css from './check/css.mjs';
import * as demo from './check/demo.mjs';
import * as diagrams from './check/diagrams.mjs';
import * as files from './check/files.mjs';
import * as headers from './check/headers.mjs';
import * as languages from './check/languages.mjs';
import * as pages from './check/pages.mjs';
import * as scripts from './check/scripts.mjs';
import * as search from './check/search.mjs';
import * as server from './check/server.mjs';
import * as signedIn from './check/signed-in.mjs';
import * as truth from './check/truth.mjs';
import * as used from './check/used.mjs';
import * as weight from './check/weight.mjs';

// The template tag, the texts, what the build reads from the network, the
// build on test documents, the rules of a page on test pages, and the
// reader and layout of the documents' diagrams on small diagrams.
for (const step of [basics.templateTag, basics.network, basics.testDocuments, pages.pageRules, diagrams.diagramRules]) await runStep(step);

if (!isFile(join(dist, 'index.html'))) {
  console.error('dist/ is not built: run node tools/build.mjs first');
  process.exit(1);
}

// The site as it is built, and more builds of it in temporary folders (with
// the pseudo-languages, with index open, with every language live), which
// the steps make with builtWith. The languages and pages of the site come
// from site/i18n and site/pages.
const scratch = mkdtempSync(join(tmpdir(), 'homesm-website-check-'));
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }));
// Every build aside tells `read` the texts its pages read and is kept in
// `built`, for the step that finds a text or an icon no page uses.
const read = new Set();
const built = [];
const context = {
  site: readSite(dist),
  read,
  built,
  modules: findPages(join(root, 'site', 'pages')).modules.map(({ path, localized }) => ({ path, localized })),
  liveOf: (pseudo) => readLocales(join(root, 'site', 'i18n'), { pseudo }).live,
  scratch,
  builtWith: (name, options) => {
    build({ docs: docsDir, out: join(scratch, name), log: () => {}, read: (key) => read.add(key), ...options });
    const site = readSite(join(scratch, name));
    built.push(site);
    return site;
  },
};

for (const step of [
  pages.everyPage,
  pages.markup,
  diagrams.diagrams,
  pages.data,
  pages.releaseNotes,
  search.search,
  languages.languages,
  languages.texts,
  files.files,
  truth.names,
  truth.truth,
  truth.money,
  css.physical,
  scripts.scripts,
  demo.demo,
  weight.weight,
  used.used,
  headers.edge,
  signedIn.signedIn,
  headers.headers,
  css.contrast,
  server.server,
]) {
  await runStep(step, context);
}

if (problems.length) {
  console.error(`\nCheck failed: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
  for (const problem of problems.slice(0, 60)) console.error(`  ${problem}`);
  if (problems.length > 60) console.error(`  … and ${problems.length - 60} more`);
  process.exit(1);
}
console.log('\nCheck passed');
