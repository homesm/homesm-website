// The template tag, the texts and the release index's reader; and the
// build itself, on the documents, pages and assets of tests/fixture/.

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { marked, releaseFiles } from '../../site/components/download/index.mjs';
import { build, DEMO_URL, failureLines, readReleases, root } from '../build.mjs';
import { compactScript } from '../lib/assets.mjs';
import { normalizeCatalogue } from '../lib/catalogue.mjs';
import { html as htmlTag, safeHref } from '../lib/html.mjs';
import { normalizeRelease, RELEASE_FILES } from '../lib/release-index.mjs';
import { MAX_BYTES, readSource, reason } from '../lib/remote.mjs';
import { createTexts, makeT, PSEUDO_LOCALES, pseudoText } from '../lib/texts.mjs';
import { ROBOTS, ROBOTS_TXT, ROBOTS_TXT_OPEN, RULES, namesProblems, fail, step, walk, toUrl, isFile, sha10, readJsonFile, readSite, proves } from './common.mjs';
import { checkPages, releasesProblems } from './pages.mjs';
import { PORTS } from './server.mjs';

// 0. The template tag, the addresses a page may link to, and the texts.
export const templateTag = step('the template tag escapes every value, a link leads only to the site or the web, and the texts keep blanks and links', () => {
  const tricky = '"><b x=\'y\'>&amp;';
  const out = String(htmlTag`<p title="${tricky}">${'<script>&"\''}${htmlTag`<i>${'<'}</i>`}${['a', '<']}${null}${false}</p>`);
  const want = '<p title="&quot;&gt;&lt;b x=&#39;y&#39;&gt;&amp;amp;">&lt;script&gt;&amp;&quot;&#39;<i>&lt;</i>a&lt;</p>';
  if (out !== want) fail(`the template tag wrote ${out}, expected ${want}`);
  for (const href of ['javascript:alert(1)', 'JavaScript:alert(1)', ' /x/', 'data:text/html,x', '//brand.example/', '/\\brand.example', 'http://brand.example/', 'vbscript:x', 'mailto:hello@brand.example']) {
    let refused = false;
    try {
      safeHref(href);
    } catch {
      refused = true;
    }
    if (!refused) fail(`the build lets a page link to ${JSON.stringify(href)}`);
  }
  for (const href of ['/', '/docs/running/#where', '#top', 'https://github.com/homesm']) {
    try {
      safeHref(href);
    } catch (error) {
      fail(`the build refuses the address ${href}: ${error.message}`);
    }
  }
  const locale = { tag: 'en', status: 'live', intl: 'en' };
  const texts = { namespace: () => ({ go: 'Read [the "docs"](docs) & <b>more</b>, {count} times.', plain: 'Read [the docs](docs).' }) };
  const t = makeT({ texts, locale, english: locale, namespaces: ['test'], where: 'the test page' });
  const rich = String(t.rich('test.go', { links: { docs: '/docs/' }, vars: { count: 1200 } }));
  const richWant = 'Read <a href="/docs/">the &quot;docs&quot;</a> &amp; &lt;b&gt;more&lt;/b&gt;, 1,200 times.';
  if (rich !== richWant) fail(`t.rich wrote ${rich}, expected ${richWant}`);
  for (const [run, part] of [
    [() => t.rich('test.go', { links: { docs: 'javascript:alert(1)' }, vars: { count: 1 } }), 'links to "javascript:alert(1)"'],
    [() => t.rich('test.go', { links: {}, vars: { count: 1 } }), 'which the test page does not give'],
    [() => t.rich('test.go', { links: { docs: '/docs/' } }), 'has the blank {count}'],
    [() => t('test.plain'), 'holds a marked link'],
    [() => t('test.missing'), 'Missing text "test.missing"'],
    [() => t('other.go'), 'does not name the namespace "other"'],
  ]) {
    let message = '';
    try {
      run();
    } catch (error) {
      message = error.message;
    }
    if (!message.includes(part)) fail(`the texts did not refuse: ${part}${message ? ` (they said: ${message})` : ''}`);
  }
  const pseudo = pseudoText('{count} items in [the docs](docs) of {name}');
  if (!pseudo.startsWith('{count} ') || !pseudo.includes('](docs)') || !pseudo.includes('{name}') || /[a-z]{3}/.test(pseudo.replace(/\{[a-z]+\}|\]\([a-z]+\)/g, ''))) fail(`the pseudo-language wrote ${pseudo}: its blanks or links are broken, or plain letters are left`);
  // A list of texts (t.list): each item filled, and refused, as t() fills
  // and refuses one; a missing key and a key that is no list fail.
  const lists = makeT({ texts: { namespace: () => ({ steps: ['Unpack it.', 'Run {program}.'], linked: ['Read [the docs](docs).'], one: 'Not a list.' }) }, locale, english: locale, namespaces: ['test'], where: 'the test page' });
  const steps = lists.list('test.steps', { program: 'homesm' });
  if (JSON.stringify(steps) !== JSON.stringify(['Unpack it.', 'Run homesm.'])) fail(`t.list wrote ${JSON.stringify(steps)}, expected ["Unpack it.","Run homesm."]`);
  for (const [run, part] of [
    [() => lists.list('test.missing'), 'Missing text "test.missing"'],
    [() => lists.list('test.one'), 'is not a list of texts'],
    [() => lists.list('test.steps'), 'has the blank {program}'],
    [() => lists.list('test.linked'), 'holds a marked link'],
  ]) {
    let message = '';
    try {
      run();
    } catch (error) {
      message = error.message;
    }
    if (!message.includes(part)) fail(`t.list did not refuse: ${part}${message ? ` (it said: ${message})` : ''}`);
  }
  // In a pseudo-language every item of a list is accented: each platform's
  // steps, read as the Download page reads them, with the blanks it fills
  // ({address}, which stays as it is written).
  const pseudoT = makeT({ texts: createTexts(join(root, 'site', 'i18n'), { tag: 'en' }), locale: { ...PSEUDO_LOCALES[0] }, english: { tag: 'en', status: 'live', intl: 'en' }, where: 'the test page' });
  const platforms = readJsonFile(join(root, 'site', 'data', 'platforms.json')).filter((entry) => pseudoT.has(`facts.platforms.${entry.id}.steps`));
  if (!platforms.length) fail('no platform of site/data/platforms.json has steps in facts.json');
  for (const entry of platforms) {
    const vars = { address: entry.address ?? '' };
    const accented = pseudoT.list(`facts.platforms.${entry.id}.steps`, vars);
    if (!accented.length || accented.some((item) => /[A-Za-z]{3}/.test(item.split(vars.address || '\u0000').join(' ')))) fail(`t.list in ${PSEUDO_LOCALES[0].tag} wrote ${JSON.stringify(accented)}: an item is not accented`);
  }
  // A step's address is code, with its slash at the end or not (marked()).
  const inStep = String(marked('Open http://<machine>:8080/. Then http://localhost:8080, and ?panel or homesm.exe.'));
  const stepsWant = 'Open <code translate="no">http://&lt;machine&gt;:8080/</code>. Then <code translate="no">http://localhost:8080</code>, and <code translate="no">?panel</code> or <code translate="no">homesm.exe</code>.';
  if (inStep !== stepsWant) fail(`marked() wrote ${inStep}, expected ${stepsWant}`);
  // The template tag holds a value after href=" and src=" to an address a
  // page may use, wherever it comes from.
  for (const bad of ['javascript:alert(1)', 'http://brand.example/', 'data:image/png;base64,x', '//brand.example/x']) {
    for (const [run, what] of [
      [() => htmlTag`<a href="${bad}">x</a>`, 'href'],
      [() => htmlTag`<img alt="" src="${bad}">`, 'src'],
    ]) {
      let message = '';
      try {
        run();
      } catch (error) {
        message = error.message;
      }
      if (!message.includes(`The ${what} of a tag links to "${bad}"`)) fail(`the template tag let ${what}="${bad}" through${message ? ` (it said: ${message})` : ''}`);
    }
  }
  if (String(htmlTag`<a href="${'/docs/'}" data-x="${'javascript:x'}">${'javascript:x'}</a><img alt="" src="${'/assets/a.webp'}" srcset="${'/assets/a.webp 1x'}">`) !== '<a href="/docs/" data-x="javascript:x">javascript:x</a><img alt="" src="/assets/a.webp" srcset="/assets/a.webp 1x">') fail('the template tag refused addresses of the site, or held text that is no address');
  // A build error of its own is its message; any other is printed with the
  // places of its stack, file and line.
  const own = failureLines(new Error('site/data/x.json: a row lacks its id'));
  let slip;
  try {
    null.startsWith('x');
  } catch (error) {
    slip = failureLines(error);
  }
  if (own.length !== 1 || !own[0].startsWith('Build failed: site/data/x.json')) fail(`a build error of its own is printed as ${JSON.stringify(own)}`);
  if (!(slip.length > 1 && slip[0].startsWith('Build failed: Cannot read properties of null') && slip.some((line) => line.includes('check/build.mjs:')))) fail(`a slip in a page is printed without its place: ${JSON.stringify(slip)}`);
  // The release index keeps a file that is built and not yet published, with
  // its name and size and no address, leaves out what is not a file, and
  // passes over what no page shows (changes).
  const release = normalizeRelease({ version: '0.1.0', changes: '- Lists open faster.', files: [{ platform: 'x86_64-windows', name: 'homesm-0.1.0-windows-x86_64.zip', url: null, size: 38538899 }, { platform: 'x86_64-linux-musl', url: 'https://github.com/homesm/homesm/releases/download/v0.1.0/homesm-0.1.0-linux-x86_64.tar.gz', size: 1 }, { platform: 'odd' }] });
  const kept = JSON.stringify(release.files.map(({ name, url, size }) => [name, url, size]));
  if (kept !== JSON.stringify([['homesm-0.1.0-windows-x86_64.zip', null, 38538899], ['homesm-0.1.0-linux-x86_64.tar.gz', 'https://github.com/homesm/homesm/releases/download/v0.1.0/homesm-0.1.0-linux-x86_64.tar.gz', 1]])) fail(`the release index keeps the files ${kept}`);
  // Every platform of the Download page finds its files in a release's list,
  // by the names HomeSM's list has (its .github/updates.mjs).
  const listed = ['x86_64-linux-musl', 'aarch64-linux-musl', 'armv7-linux-musl', 'riscv64-linux-musl', 'x86_64-windows', 'aarch64-macos', 'x86_64-macos', 'aarch64-android', 'armv7-android', 'android-app'];
  const full = { version: '0.1.0', released: '2027-01-02T00:00:00.000Z', files: listed.map((platform) => ({ platform, name: platform, url: `${RELEASE_FILES}v0.1.0/${platform}`, size: 1 })) };
  for (const entry of readJsonFile(join(root, 'site', 'data', 'platforms.json')).filter(({ os }) => !['docker', 'browser'].includes(os))) {
    const files = releaseFiles({ data: { release: full } }, entry);
    if (!files.length) fail(`platforms.json: "${entry.id}" names no file of a release`);
    for (const file of files) if (!file.url?.startsWith(`${RELEASE_FILES}v0.1.0/`)) fail(`platforms.json: "${entry.id}" does not find its file ${file.name} in the list of a release`);
  }
  return `escaping, 13 addresses, 12 texts and lists, the steps of ${platforms.length} platforms, addresses in steps, 8 addresses after href and src, the print of a failed build, the files of a release`;
});

// What the build reads from another host: a catalogue and a release index
// with hostile values, and hosts that redirect, answer too much or slowly.
export const network = step('input from the network: an item or a file of the wrong kind, type or address is left out with a warning, a version that is none refuses the release, a redirect is not followed and an answer over 4 MB is not read', async () => {
  const good = { level: 'official', manifest: { id: 'homesm.a', name: 'A', summary: 'One.', version: '1.0.0', item: 'recipe', languages: ['en'] } };
  const item = (changes) => ({ ...good, manifest: { ...good.manifest, ...changes } });
  const catalogueCases = proves(
    (items) => normalizeCatalogue({ items }).left,
    'a catalogue',
    [
      [[item({ item: 'constructor' })], 'the item 1 (homesm.a) is left out: its kind "constructor" is not one the site has a name for'],
      [[item({ item: 'toString' })], 'its kind "toString"'],
      [[item({ name: { toString: 'x' } })], 'its name is not a text'],
      [[item({ name: ['A'] })], 'its name is not a text'],
      [[item({ summary: 'x'.repeat(1001) })], 'its summary is not a text of at most 1000 characters'],
      [[item({ version: 7 })], 'its version is not a text'],
      [[item({ languages: 'en' })], 'its languages are not a list of language tags'],
      [[item({ languages: ['<b>'] })], 'its languages are not a list'],
      [[{ ...good, level: 'verified' }], 'its level "verified" is not official or community'],
      [[{ ...good, manifest: 5 }], 'its manifest is not an object'],
      [[null, 'x'], 'the item 2 is left out: it is not an object'],
    ],
    [[[good, { ...good, manifest: { ...good.manifest, id: 'homesm.b' }, author: { login: 'someone' } }], 'two good items']],
  );
  const kept = normalizeCatalogue({ items: [good, item({ item: 'constructor' }), null], withdrawn: 'x' });
  if (kept.items.length !== 1 || kept.items[0].id !== 'homesm.a') fail(`the catalogue kept ${JSON.stringify(kept.items)} of a good item and two bad ones`);
  const file = { platform: 'x86_64-linux-musl', name: 'homesm-0.1.0-linux-x86_64.tar.gz', url: 'https://github.com/homesm/homesm/releases/download/v0.1.0/homesm-0.1.0-linux-x86_64.tar.gz', size: 1, sha512: 'a'.repeat(128) };
  const releaseCases = proves(
    (files) => normalizeRelease({ version: '0.1.0', files }).left,
    'a release index',
    [
      [[{ ...file, url: 'javascript:alert(1)' }], 'the file 1 (x86_64-linux-musl) is left out: its address is not one on https://github.com/homesm/homesm/releases/download/'],
      [[{ ...file, url: 'http://github.com/homesm/homesm/releases/download/v0.1.0/x.tar.gz' }], 'its address is not one on'],
      [[{ ...file, url: 'https://github.com.brand.example/homesm/homesm/releases/download/v0.1.0/x' }], 'its address is not one on'],
      [[{ ...file, url: 'https://github.com/someone-else/homesm/releases/download/v0.1.0/x' }], 'its address is not one on'],
      [[{ ...file, url: 'https://github.com/homesm/homesm/releases/download/../../../../someone-else/x/releases/download/v1/x' }], 'its address is not one on'],
      [[{ ...file, url: 'https://github.com/homesm/homesm/releases/download/%2e%2e/%2e%2e/%2e%2e/%2e%2e/someone-else/x' }], 'its address is not one on'],
      [[{ ...file, url: 'https://raw.githubusercontent.com/homesm/homesm/updates/x.tar.gz' }], 'its address is not one on'],
      [[{ ...file, url: 'https://github.com/homesm/homesm/releases/download/x" onclick="y' }], 'its address is not one on'],
      [[{ ...file, size: '40 MB' }], 'its size is not a number of bytes'],
      [[{ ...file, name: '../../etc/passwd' }], 'its name is not a file name'],
      [[{ ...file, platform: { x: 1 } }], 'its platform is not a short text'],
    ],
    [[[file, { ...file, url: null, sha512: null }], 'a published file and one that is not yet']],
  );
  const sums = normalizeRelease({ version: '0.1.0', files: [file, { ...file, sha512: 'x' }] }).files.map((kept) => kept.sha512);
  if (sums[0] !== file.sha512 || sums[1] !== '') fail(`the release index kept the checksums ${JSON.stringify(sums)} of a file with one and a file with none`);
  let refused = '';
  try {
    normalizeRelease({ version: '../../x', files: [] });
  } catch (error) {
    refused = error.message;
  }
  if (!refused.includes('its version "../../x" is not a version')) fail(`the release index took the version "../../x"${refused ? ` (it said: ${refused})` : ''}`);
  // A host that redirects, one that answers more than 4 MB, and one that says
  // so: each is refused, and the build would take the copy.
  const big = Buffer.alloc(MAX_BYTES + 1, 32);
  const server = createServer((request, response) => {
    if (request.url === '/redirect') response.writeHead(302, { location: '/ok' }).end();
    else if (request.url === '/big') response.writeHead(200, { 'content-type': 'application/json' }).end(big);
    else if (request.url === '/stream') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.write(big);
      response.end();
    } else response.writeHead(200, { 'content-type': 'application/json' }).end('{"items":[]}');
  });
  let port;
  for (port = PORTS[0]; port <= PORTS[1]; port++) {
    const listening = await new Promise((resolve) => {
      server.once('error', () => resolve(false));
      server.listen(port, '127.0.0.1', () => resolve(true));
    });
    if (listening) break;
  }
  if (port > PORTS[1]) {
    fail(`no free port from ${PORTS[0]} to ${PORTS[1]} for a host that answers the build`);
    return '';
  }
  const said = async (path) => {
    try {
      await readSource(`http://127.0.0.1:${port}${path}`);
      return '';
    } catch (error) {
      return reason(error);
    }
  };
  try {
    if (await said('/ok')) fail('the build could not read a plain answer of a host');
    const redirect = await said('/redirect');
    if (!/redirect/i.test(redirect)) fail(`the build followed a redirect${redirect ? ` (it said: ${redirect})` : ''}`);
    const large = await said('/big');
    if (!large.includes(`more than ${MAX_BYTES}`)) fail(`the build read an answer of ${big.length} bytes${large ? ` (it said: ${large})` : ''}`);
    const streamed = await said('/stream');
    if (!streamed.includes(`it is more than ${MAX_BYTES} bytes`)) fail(`the build read an answer of ${big.length} bytes that did not say its length${streamed ? ` (it said: ${streamed})` : ''}`);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  return `${catalogueCases + releaseCases + 5} test cases, a host on port ${port}`;
});

// 1. The build itself, on a small set of documents made for this check.
export const testDocuments = step('the build, on test documents', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'homesm-website-'));
  const fixture = join(root, 'tests', 'fixture');
  // Every build here takes the test release notes and the test assets (a
  // shared style sheet of small parts, and the sheet of page-index), and
  // says nothing.
  const given = { releases: join(fixture, 'releases.md'), assets: join(fixture, 'assets'), log: () => {} };
  const read = (...path) => readFileSync(join(tmp, ...path), 'utf8');
  const expect = (text, part, what) => {
    if (!(part instanceof RegExp ? part.test(text) : text.includes(part))) fail(`test documents: ${what}: expected ${part}`);
  };
  const refuse = (text, part, what) => {
    if (part instanceof RegExp ? part.test(text) : text.includes(part)) fail(`test documents: ${what}: did not expect ${part}`);
  };
  try {
    const scripts = join(fixture, 'scripts');
    cpSync(join(fixture, 'docs'), join(tmp, 'docs'), { recursive: true });
    writeFileSync(join(tmp, 'docs', 'development', 'security.md'), '# Security\n\nA page that is left out.\n');
    writeFileSync(join(tmp, 'docs', 'contracts', 'remote-access-protocol.md'), '# The protocol\n\nA page that is left out.\n');
    build({ docs: join(tmp, 'docs'), pages: join(fixture, 'pages'), scripts, out: join(tmp, 'a'), ...given });
    const start = read('a', 'docs', 'index.html');
    expect(start, 'href="/docs/modules/demo/"', 'a link to a page');
    expect(start, 'href="/docs/modules/demo/#second-part"', 'a link to a heading');
    expect(start, '<a href="/docs/contracts/">contracts</a>', 'a link to a folder\'s README');
    expect(start, '<a href="/docs/contracts/">the folder</a>', 'a link to a folder');
    expect(start, '<span class="repo-path" title="In the HomeSM repository: docs/research/study.md">a study</span>', 'a link to a page that is left out');
    expect(start, 'title="In the HomeSM repository: tools/check.sh"', 'a link out of the docs folder');
    expect(start, '<a href="https://updates.brand.example/dev.json" rel="external noopener noreferrer">', 'a link to the web');
    if (existsSync(join(tmp, 'a', 'docs', 'research'))) fail('test documents: research/ was rendered');
    for (const page of ['contracts/remote-access-protocol', 'development/security']) {
      if (existsSync(join(tmp, 'a', 'docs', page))) fail(`test documents: docs/${page}.md was rendered`);
    }
    for (const file of walk(join(tmp, 'a')).filter((name) => name.endsWith('.html'))) {
      for (const problem of namesProblems(readFileSync(file, 'utf8'))) fail(`test documents: ${toUrl(file, join(tmp, 'a'))} names ${problem}`);
    }
    // The check of names must be able to fail.
    const caughtNames = namesProblems(
      'status.home-sm.com, support@home-sm.com, hello@home-sm.com, https://myhome-sm.com and myhome-sm.com/link, relay.home-sm.com, a.relay.home-sm.com, ab.eu1.relay.home-sm.com, test.home-sm.com, api.test.home-sm.com; ' +
        'fine: home-sm.com, www.home-sm.com, k7f2q9.myhome-sm.com/mcp/v1, a.eu1.relay.home-sm.com, api.home-sm.com',
    );
    const wrongNames = ['status.home-sm.com', 'support@home-sm.com', 'hello@home-sm.com', '://myhome-sm.com', 'myhome-sm.com,', 'relay.home-sm.com', 'a.relay.home-sm.com', 'ab.eu1.relay.home-sm.com', 'test.home-sm.com', 'api.test.home-sm.com'];
    for (const part of wrongNames) {
      if (!caughtNames.some((problem) => problem.startsWith(part))) fail(`the check did not catch the name ${part}`);
    }
    if (caughtNames.length !== wrongNames.length) fail(`the check of names found ${caughtNames.length} problems where there are ${wrongNames.length}: ${caughtNames.join('; ')}`);
    const demo = read('a', 'docs', 'modules', 'demo', 'index.html');
    expect(demo, '<h2 id="part">', 'a heading\'s anchor');
    expect(demo, '<h2 id="part-1">', 'the anchor of a second heading of the same name');
    expect(demo, 'class="align-right"', 'a column aligned right');
    expect(demo, 'class="align-center"', 'a centred column');
    refuse(demo, ' style=', 'an inline style');
    expect(demo, `<img src="/assets/docs/modules-pic.${sha10(readFileSync(join(fixture, 'docs', 'modules', 'pic.svg')))}.svg" alt="A picture"`, 'a picture beside the documents');
    refuse(demo, 'far.png"', 'a picture on another host');
    // A Mermaid block is drawn, named by the heading above it, with its text
    // under it.
    expect(demo, '<figure class="diagram" dir="ltr">', 'a diagram, left to right');
    expect(demo, 'role="img" aria-label="Second part: a diagram of 2 parts"', 'a flowchart named by the heading above it');
    expect(demo, 'role="img" aria-label="Its steps: a diagram of 2 steps"', 'a sequence diagram named by the heading above it');
    expect(demo, '<summary>The diagram as text</summary>\n<pre tabindex="0"><code class="language-mermaid">flowchart LR', 'a diagram\'s Mermaid text');
    expect(demo, '&lt;b&gt;raw&lt;/b&gt;', 'HTML in a document shown as text');
    refuse(demo, 'href="javascript:', 'a script link');
    expect(demo, '<summary>On this page</summary>', 'the list of a page\'s parts');
    expect(demo, '<a href="/docs/modules/demo/" aria-current="page">Demo</a>', 'the page marked in the list of documents');
    // Every way in from away is in one group of the list, the service last,
    // and no module of that group is listed a second time.
    expect(demo, /<summary>Remote access<\/summary>\s*<ul>\s*<li><a href="\/docs\/remote-access\/">Overview<\/a><\/li>\s*<li><a href="\/docs\/modules\/tailscale\/">Tailscale<\/a><\/li>\s*<li><a href="\/docs\/remote-access\/remote-link\/">HomeSM Remote Link<\/a><\/li>\s*<\/ul>/, 'the ways in from away in one group');
    const groups = [...demo.matchAll(/<details class="group"[^>]*>\s*<summary>([^<]*)<\/summary>/g)].map((m) => m[1]).join(', ');
    if (groups !== 'The system, Contracts, Modules, Remote access, Development') fail(`test documents: the groups of the list are ${groups}`);
    const ways = read('a', 'docs', 'remote-access', 'index.html');
    expect(ways, '<td><span class="rank rank-2">2</span></td>', 'a rank under Simplicity drawn as a mark');
    expect(ways, '<td>3</td>', 'a number under another heading left as it is');
    expect(ways, '<td>none</td>', 'a word under Simplicity left as it is');
    if (demo.split('href="/docs/modules/tailscale/"').length !== 2) fail('test documents: a module of the group Remote access is listed twice');
    // The page of the service is the only document that leads to its price.
    refuse(demo, 'What the service costs', 'the service\'s price named under every document');
    expect(read('a', 'docs', 'remote-access', 'remote-link', 'index.html'), 'What the service costs is on the page <a href="/remote-link/">', 'the service\'s price named under its own document');
    const first = read('a', 'index.html');
    expect(first, '<pre tabindex="0"><code class="language-bash">second command', 'a code block taken from running.md');
    expect(first, '<code>sh build.sh</code>', 'a command checked against running.md');
    expect(first, `href="${DEMO_URL}"`, 'the demo\'s address');
    expect(first, 'href="/assets/site.', 'the style sheet of a page behind the preview gate');
    // The shared style sheet, then the page's own: a page kept as HTML has the
    // body class page-<its name>, and the test assets have a sheet for
    // page-index. No other page loads it.
    expect(first, '<body class="page-index">', 'the body class of a page kept as HTML');
    expect(first, /<link rel="stylesheet" href="\/assets\/site\.[0-9a-f]{10}\.css">\n<link rel="stylesheet" href="\/assets\/index\.[0-9a-f]{10}\.css">\n/, 'the shared style sheet, then the sheet of the page');
    refuse(start, 'assets/index.', 'the sheet of a page on a page whose body class does not name it');
    // A page module takes its command from running.md (ctx.running), and a
    // code box is written left to right.
    expect(read('a', 'commands', 'index.html'), '<pre tabindex="0" dir="ltr"><code translate="no">second command</code></pre>', 'a command a page module takes from running.md');
    // A page behind the gate runs the site's two scripts and no other.
    expect(first, /<head>[\s\S]*<script src="\/assets\/theme\.[0-9a-f]{10}\.js"><\/script>[\s\S]*<\/head>/, 'theme.js, in the head and not deferred');
    expect(first, /<script src="\/assets\/site\.[0-9a-f]{10}\.js" defer><\/script>/, 'site.js, deferred');
    if ((first.replace(/<script type="application\/ld\+json">.*?<\/script>/, '').match(/<script\b/g) ?? []).length !== 2) fail('test documents: a page that names no script of its own runs more than theme.js and site.js');
    // A page outside the preview gate loads its files, and its script, from its own folder.
    const open = read('a', 'signed-in', 'index.html');
    // published compacted: without its comment lines and indents
    const scriptHash = sha10(compactScript(readFileSync(join(scripts, 'page.js'), 'utf8').replace(/\r\n/g, '\n'), 'page.js'));
    expect(open, `<script src="/signed-in/assets/page.${scriptHash}.js" defer></script>`, 'the script of a page that names one');
    if ((open.match(/<script\b/g) ?? []).length !== 1) fail('test documents: a page outside the preview gate runs a script it does not name');
    expect(open, '<link rel="stylesheet" href="/signed-in/assets/site.', 'the style sheet of a page outside the preview gate');
    expect(open, '<link rel="icon" href="/signed-in/assets/icon.', 'the icon of a page outside the preview gate');
    if ((open.match(/<link rel="stylesheet"/g) ?? []).length !== 1) fail('test documents: a page outside the preview gate loads more than the shared style sheet');
    refuse(open, '"/assets/', 'a file from behind the preview gate on a page outside it');
    if (!isFile(join(tmp, 'a', 'signed-in', 'assets', `page.${scriptHash}.js`))) fail('test documents: the script of a page was not written beside it');
    const robotsTxt = RULES.index === 'open' ? ROBOTS_TXT_OPEN(RULES.origin) : ROBOTS_TXT;
    if (read('a', 'robots.txt') !== robotsTxt) fail(`test documents: robots.txt is not exactly ${JSON.stringify(robotsTxt)}`);

    // The release notes: /releases/ lists every entry, each version has its
    // page, and the servers' page has a part for each of its entries.
    const notesIndex = read('a', 'releases', 'index.html');
    expect(notesIndex, '<li><a href="/releases/0.2.0-beta.1/">HomeSM 0.2.0-beta.1</a></li>', 'a version on /releases/');
    expect(notesIndex, '<li><a href="/releases/servers/#homesm-relay-0.1.0">homesm-relay 0.1.0</a></li>', 'a program of the servers on /releases/');
    const notesVersion = read('a', 'releases', '0.2.0', 'index.html');
    expect(notesVersion, '<title>HomeSM 0.2.0 · Release notes</title>', 'the title of a version\'s page');
    expect(notesVersion, '<h1>HomeSM 0.2.0</h1>', 'the heading of a version\'s page');
    expect(notesVersion, '<a href="/docs/modules/demo/">a link to a page</a>', 'a link in the release notes, as it is written');
    const notesServers = read('a', 'releases', 'servers', 'index.html');
    expect(notesServers, '<h2 id="homesm-relay-0.2.0">homesm-relay 0.2.0</h2>', 'a program\'s part on the servers\' page');
    expect(notesServers, '<p>The first version of the update program.</p>', 'the text of an entry');
    const fixtureNotes = readReleases(given.releases);
    const notesFound = releasesProblems(join(tmp, 'a'), fixtureNotes);
    if (notesFound.length) fail(`test documents: the release notes: ${notesFound.join('; ')}`);
    // The check of the release notes must be able to fail: a version without
    // its page, an entry without its part.
    const caughtNotes = releasesProblems(
      join(tmp, 'a'),
      {
        ...fixtureNotes,
        home: { ...fixtureNotes.home, entries: [...fixtureNotes.home.entries, { version: '0.0.9', url: '/releases/0.0.9/' }] },
        servers: { ...fixtureNotes.servers, entries: [...fixtureNotes.servers.entries, { program: 'homesm-fetch', version: '0.0.9', id: 'homesm-fetch-0.0.9' }] },
      },
    );
    for (const part of ['the page /releases/0.0.9/ of HomeSM 0.0.9 is missing', '/releases/servers/ has no part #homesm-fetch-0.0.9']) {
      if (!caughtNotes.some((problem) => problem.startsWith(part))) fail(`the check did not catch: ${part}`);
    }
    if (caughtNotes.length !== 2) fail(`the check of the release notes found ${caughtNotes.length} problems where there are 2: ${caughtNotes.join('; ')}`);
    rmSync(join(tmp, 'a', 'releases', 'servers'), { recursive: true });
    if (!releasesProblems(join(tmp, 'a'), fixtureNotes).includes('the page /releases/servers/ is missing')) fail('the check did not catch: the page /releases/servers/ is missing');

    // The build refuses release notes that do not keep to their structure.
    const notesText = readFileSync(given.releases, 'utf8').replace(/\r\n/g, '\n');
    const badNotes = join(tmp, 'releases.md');
    for (const [from, to, reason, what] of [
      ['# Release notes\n', 'Text first.\n\n# Release notes\n', 'it starts with its title', 'text before the title'],
      ['### 0.2.0\n', '### next\n', '"next" is not a version of HomeSM', 'a heading that is not a version'],
      ['### 0.1.0\n', '### 0.3.0\n', '"0.3.0" stands after 0.2.0-beta.1: the newest version comes first', 'versions out of order'],
      ['### 0.2.0-beta.1\n', '### 0.2.0-beta.2\n', '"0.2.0-beta.2" is there twice', 'a version twice'],
      ['### homesm-relay 0.1.0\n', '### homesm-relay 0.3.0\n', '"homesm-relay 0.3.0" stands after 0.2.0', 'a program\'s versions out of order'],
      ['The first version.\n', '', '"0.1.0" has no text', 'an entry without text'],
      ['## HomeSM Remote Link servers\n', '## Servers\n', '"Servers": the parts are', 'a part the notes do not have'],
      ['### homesm-fetch 0.1.0\n', '### homesm-gateway 0.1.0\n', '"homesm-gateway 0.1.0" is not a program of the servers', 'a program the servers do not have'],
      ['### homesm-fetch 0.1.0\n\nThe first version of the update program.\n', '', 'has no entry of homesm-fetch', 'a program without notes'],
      ['A version before it.\n', 'A version before it.\n\n#### More\n\nText.\n', '"More": an entry holds no heading', 'a heading inside an entry'],
      ['A version before it.', 'A version [elsewhere](https://brand.example/).', 'the link https://brand.example/ does not lead to a page of this site', 'a link to another host'],
      ['A version before it.', 'A version [elsewhere](//brand.example/).', 'the link //brand.example/ does not lead to a page of this site', 'a link to another host without its scheme'],
      ['A version before it.', 'A picture ![x](/assets/icon.svg).', 'the picture /assets/icon.svg in the release notes', 'a picture'],
      ['A version before it.', 'A version.\n\n```mermaid\nflowchart LR\n  a --> b\n```', 'a Mermaid diagram in the release notes; they hold no picture', 'a diagram'],
    ]) {
      if (!notesText.includes(from)) {
        fail(`test documents: the test release notes have no "${from.trim()}" to make ${what} of`);
        continue;
      }
      writeFileSync(badNotes, notesText.replace(from, to));
      let message = '';
      try {
        build({ docs: join(fixture, 'docs'), pages: join(fixture, 'pages'), scripts, out: join(tmp, 'e'), ...given, releases: badNotes });
      } catch (error) {
        message = error.message;
      }
      if (!message) fail(`test documents: release notes with ${what} were accepted`);
      else if (!message.includes(reason)) fail(`test documents: release notes with ${what} were refused for another reason: ${message}`);
    }

    // A diagram the site cannot draw fails the build with the document and
    // the line of the document it is on.
    const demoText = readFileSync(join(fixture, 'docs', 'modules', 'demo.md'), 'utf8').replace(/\r\n/g, '\n');
    const brokenDocs = join(tmp, 'docs-broken');
    cpSync(join(fixture, 'docs'), brokenDocs, { recursive: true });
    writeFileSync(join(brokenDocs, 'modules', 'demo.md'), demoText.replace('  a --> b\n', '  a --> b\n  a --o b\n'));
    const brokenLine = demoText.split('\n').indexOf('  a --> b') + 2;
    let brokenMessage = '';
    try {
      build({ docs: brokenDocs, pages: join(fixture, 'pages'), scripts, out: join(tmp, 'h'), ...given });
    } catch (error) {
      brokenMessage = error.message;
    }
    if (!brokenMessage.startsWith(`docs/modules/demo.md, line ${brokenLine}: the diagram cannot be drawn: "a --o b" cannot be read`)) fail(`test documents: a diagram that cannot be drawn ${brokenMessage ? `was refused as: ${brokenMessage}` : 'was accepted'}`);

    build({ docs: join(fixture, 'docs'), pages: join(fixture, 'pages'), scripts, out: join(tmp, 'b'), sourceUrl: 'https://brand.example/source/', ...given });
    expect(read('b', 'docs', 'index.html'), '<a href="https://brand.example/source/blob/main/docs/research/study.md" rel="external noopener noreferrer">a study</a>', 'a link to the repository when its address is given');

    // The build refuses a page whose command is not in running.md as the page
    // says, and a page that names a script the site does not have.
    for (const [pages, reason, what] of [
      ['pages-bad', 'running.md does not have "a command nobody documented"', 'a command that running.md does not have'],
      ['pages-bad-block', 'code block 1 under "On a machine" of running.md does not hold "second command"', 'a code block that is not the one the page means'],
      ['pages-bad-mark', 'must be {{running:<heading>:<n>:<text the block holds>}}', 'a code block taken by its place alone'],
      ['pages-bad-script', 'no script named missing.js', 'a script the site does not have'],
      ['pages-bad-running', 'code block 1 under "On a machine" of running.md does not hold "second command"', 'a page module that takes a code block which is not the one it means'],
    ]) {
      let message = '';
      try {
        build({ docs: join(fixture, 'docs'), pages: join(fixture, pages), scripts, out: join(tmp, 'c'), ...given });
      } catch (error) {
        message = error.message;
      }
      if (!message) fail(`test documents: ${what} was accepted`);
      else if (!message.includes(reason)) fail(`test documents: ${what} was refused for another reason: ${message}`);
    }

    // The build refuses a page's sheet that no page loads, a file in css/
    // that is neither a part of the shared sheet nor a page's sheet, a page's
    // sheet named as the shared one, and a sheet that loads another file.
    for (const [i, [file, text, reason, what]] of [
      ['css/pages/nobody.css', '.x {\n  margin: 0;\n}\n', 'site/assets/css/pages/nobody.css: no page loads it', 'a page\'s sheet that no page loads'],
      ['css/extra.css', '.x {\n  margin: 0;\n}\n', 'site/assets/css/extra.css is neither a part of the shared style sheet', 'a file in css/ that is neither a part nor a page\'s sheet'],
      ['css/pages/site.css', '.x {\n  margin: 0;\n}\n', 'a page\'s sheet is not named site.css', 'a page\'s sheet named as the shared sheet'],
      ['css/pages/index.css', '@import "other.css";\n', 'site/assets/css/pages/index.css loads another file', 'a page\'s sheet that loads another file'],
    ].entries()) {
      const assets = join(tmp, `assets-${i}`);
      cpSync(join(fixture, 'assets'), assets, { recursive: true });
      writeFileSync(join(assets, file), text);
      let message = '';
      try {
        build({ docs: join(fixture, 'docs'), pages: join(fixture, 'pages'), scripts, out: join(tmp, 'f'), ...given, assets });
      } catch (error) {
        message = error.message;
      }
      if (!message) fail(`test documents: ${what} was accepted`);
      else if (!message.includes(reason)) fail(`test documents: ${what} was refused for another reason: ${message}`);
    }

    // The site's own pages refuse data that would make them wrong: a
    // screenshot that is not in shots.json, one without its size, and an
    // address that is no address, each with the page that writes it.
    const siteData = join(root, 'site', 'data');
    for (const [i, [name, change, reason, what]] of [
      ['shots.json', (data) => data.shots.forEach((shot) => shot.id === 'demo-home' && (shot.id = 'hom')), 'the page /demo/ (site/pages/demo.mjs): The screenshot "demo-home" on /demo/ is not in site/data/shots.json', 'a screenshot that is not in shots.json'],
      ['shots.json', (data) => data.shots.forEach((shot) => shot.id === 'demo-home' && delete shot.width), 'the screenshot "demo-home" (on /demo/) has no width and height', 'a screenshot without its width'],
      ['shots.json', (data) => data.shots.forEach((shot) => shot.id === 'room' && (shot.height = '900')), 'the screenshot "room"', 'a screenshot whose height is not a number'],
      ['boards.json', (data) => data.forEach((board) => board.makerUrl && (board.makerUrl = 'javascript:alert(1)')), 'the page /download/ (site/pages/download.mjs): The href of a tag links to "javascript:alert(1)"', 'a maker\'s address that is a script'],
      ['site.json', (data) => (data.source.url = 'http://github.com/homesm'), 'the page /about/ (site/pages/about.mjs): The button "HomeSM on GitHub" links to "http://github.com/homesm"', 'the source\'s address without https'],
    ].entries()) {
      const data = join(tmp, `data-${i}`);
      cpSync(siteData, data, { recursive: true });
      const json = readJsonFile(join(siteData, name));
      change(json);
      writeFileSync(join(data, name), JSON.stringify(json));
      let message = '';
      try {
        build({ docs: join(fixture, 'docs'), out: join(tmp, 'g'), data, log: () => {} });
      } catch (error) {
        message = error.message;
      }
      if (!message) fail(`the site's pages: ${what} was accepted`);
      else if (!message.includes(reason)) fail(`the site's pages: ${what} was refused for another reason: ${message}`);
    }

    // This check must be able to fail: a page that breaks the rules is caught.
    const bad = join(tmp, 'bad');
    mkdirSync(bad);
    writeFileSync(
      join(bad, 'index.html'),
      '<!doctype html><html lang="en"><head><title>Bad</title><meta name="viewport" content="width=device-width">' +
        '<meta name="robots" content="noindex"><script src="https://demo.brand.example/x.js"></script></head>' +
        '<body><header></header><main><h1>Bad</h1><p style="color:red">x</p><img src="https://demo.brand.example/p.png" alt="">' +
        '<a href="https://updates.brand.example/">out</a><a href="/nowhere/">gone</a><a href="#none">none</a></main><footer></footer></body></html>',
    );
    // The page outside the preview gate: script text of its own, a second
    // script, and files loaded from /assets/, which is behind the gate.
    mkdirSync(join(bad, 'signed-in'));
    mkdirSync(join(bad, 'assets'));
    writeFileSync(join(bad, 'assets', 'site.css'), '');
    writeFileSync(join(bad, 'assets', 'page.js'), '');
    writeFileSync(
      join(bad, 'signed-in', 'index.html'),
      `<!doctype html><html lang="en"><head><title>Bad</title><meta name="viewport" content="width=device-width"><meta name="robots" content="${ROBOTS}">` +
        '<link rel="stylesheet" href="/assets/site.css"><script src="/assets/page.js" defer></script><script>document.title = location.search</script></head>' +
        '<body><header></header><main><h1>Bad</h1></main><footer></footer></body></html>',
    );
    const caught = [];
    checkPages(readSite(bad), (message) => caught.push(message));
    for (const part of [
      'robots meta tag',
      '/: the canonical address is not',
      '/: the script "https://demo.brand.example/x.js" is not a file of the site\'s scripts',
      'the attribute style',
      '<script src=',
      '<img src=',
      '<a href="https://updates.brand.example/"> points to another host',
      '/nowhere/ leads nowhere',
      '#none names nothing',
      '/signed-in/: 2 <script> elements, expected one',
      '/signed-in/: a <script> with the attributes "", expected src and defer',
      '/signed-in/: a <script> with text of its own',
      '/signed-in/: /assets/site.css is loaded from outside /signed-in/assets/, and a page outside the preview gate loads only files outside it',
      '/signed-in/: /assets/page.js is loaded from outside /signed-in/assets/',
    ]) {
      if (!caught.some((message) => message.includes(part))) fail(`the check did not catch: ${part}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
