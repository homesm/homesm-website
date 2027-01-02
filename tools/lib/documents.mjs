// HomeSM's documents, rendered from Markdown: which are rendered, their
// addresses, where their links lead, their pictures and diagrams, the list
// of documents beside every one, and the code blocks of running.md that the
// install page takes.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix, relative, resolve, sep } from 'node:path';
import MarkdownIt from 'markdown-it';
import { DiagramError, diagramFigure } from './diagrams/index.mjs';
import { esc, html, raw } from './html.mjs';
import { readText, root, toPosix, walk } from './files.mjs';

// The documents' public stand-in: a few pages with every heading and code
// block the site's pages take from running.md, in the same shapes, so a
// person without the homesm repository can build and check the site.
export const STAND_IN_DOCS = join(root, 'tests', 'fixture', 'docs');

// The documents the build renders: HOMESM_DOCS when it is set; else the docs
// folder of the homesm repository beside this one (../homesm/docs); else the
// stand-in. `standIn` says whether it is the stand-in, and `note` is the line
// the build prints when it falls back to it.
export function docsFolder(env = process.env) {
  if (env.HOMESM_DOCS) {
    const dir = resolve(root, env.HOMESM_DOCS);
    return { dir, standIn: dir === STAND_IN_DOCS, note: '' };
  }
  const beside = resolve(root, '..', 'homesm', 'docs');
  if (existsSync(beside)) return { dir: beside, standIn: false, note: '' };
  return {
    dir: STAND_IN_DOCS,
    standIn: true,
    note: 'The documents: HOMESM_DOCS is not set and there is no ../homesm/docs, so the build renders the public stand-in tests/fixture/docs (the commands of running.md and a few test pages), not HomeSM\'s documents',
  };
}

// Documents that are not rendered, and why. A link to one is shown as a path
// in the HomeSM repository, as plain text, even when the repository's address
// is given.
export const LEFT_OUT_PAGES = new Map([
  ['contracts/remote-access-protocol.md', 'how a home and HomeSM Remote Link speak with each other: for those who work on that code; what a person needs to know is on /docs/remote-access/remote-link/'],
  ['development/security.md', 'how the project handles reports, its reporting duties and its keys: for those who work on HomeSM'],
  ['targets.md', 'the project\'s own targets, measurements and what is not built yet: they stay in the repository'],
]);

// The left-out documents with those of the integrations the site does not
// show: each row of site/data/integrations.json with public false leaves out
// its document (docs: "/docs/modules/alexa/" is modules/alexa.md), for the
// row's reason. The data stays the one place that says what is shown.
export function leftOutPagesOf(integrations = []) {
  const pages = new Map(LEFT_OUT_PAGES);
  for (const row of integrations ?? []) {
    if (row?.public !== false || typeof row.docs !== 'string') continue;
    const rel = /^\/docs\/(.+?)\/?$/.exec(row.docs)?.[1];
    if (!rel) throw new Error(`site/data/integrations.json: the row "${row.id}" has the document "${row.docs}", which is not an address under /docs/`);
    pages.set(`${rel}.md`, `the integration ${row.id} is not shown on the site${row.reason ? `: ${row.reason}` : ''}`);
  }
  return pages;
}

// The top-level documents in reading order; any other one follows them.
const TOP_ORDER = ['README.md', 'vision.md', 'architecture.md', 'maps.md', 'targets.md', 'running.md'];
// The folders of documents that are rendered, in the order of the list beside
// every document. Every other folder is left out.
export const FOLDERS = [
  ['contracts', 'Contracts'],
  ['modules', 'Modules'],
  ['remote-access', 'Remote access'],
  ['development', 'Development'],
];

// Modules listed with a folder's own documents and not under Modules, and the
// order of that group: every way to reach a home from away stands in one
// place, the service of HomeSM's own last.
const LISTED_WITH = new Map([['remote-access', ['README.md', 'modules/tailscale.md', 'modules/wireguard.md', 'modules/ddns.md', 'remote-link.md']]]);
const listedElsewhere = new Set([...LISTED_WITH.values()].flat().filter((rel) => rel.startsWith('modules/')));

// Headings become anchors exactly as the main project's link check makes them
// (tools/contracts/links.mjs there), so every anchor its documents use exists.
export const slug = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');

// The part of a Markdown text under one heading: from the line after it to the
// next heading of the same or a higher level. Null when there is no such heading.
export const sectionOf = (source, heading) => {
  const lines = source.split('\n');
  let fence = false;
  let start = -1;
  let level = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) fence = !fence;
    if (fence) continue;
    const m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(lines[i]);
    if (!m) continue;
    if (start < 0) {
      if (m[2] === heading) {
        start = i + 1;
        level = m[1].length;
      }
    } else if (m[1].length <= level) {
      return lines.slice(start, i).join('\n');
    }
  }
  return start < 0 ? null : lines.slice(start).join('\n');
};

// A ```mermaid block of a document, drawn as a diagram (tools/lib/diagrams/)
// and named for a screen reader by the heading above it. A diagram that
// cannot be drawn fails the build with the document and the line; the
// release notes hold none, as they hold no picture.
const diagramBlock = (tokens, idx, env) => {
  const token = tokens[idx];
  if (env.notes) throw new Error(`${env.notes}: a Mermaid diagram in the release notes; they hold no picture`);
  try {
    return diagramFigure(token.content, { name: headingAbove(tokens, idx) });
  } catch (error) {
    if (!(error instanceof DiagramError)) throw error;
    throw new Error(`docs/${env.rel}, line ${token.map[0] + 1 + error.line}: the diagram cannot be drawn: ${error.message}`);
  }
};

// The words of the nearest heading before a token, or "Diagram".
const headingAbove = (tokens, idx) => {
  for (let i = idx - 1; i > 0; i--) {
    if (tokens[i - 1].type !== 'heading_open') continue;
    const words = (tokens[i].children ?? []).filter((child) => child.type === 'text' || child.type === 'code_inline').map((child) => child.content).join('').trim();
    if (words) return words;
  }
  return 'Diagram';
};

// Marks a stretch of a page as rendered from the main project's documents;
// the check allows links to other hosts inside it.
export const inDocs = (markup) => raw(`<!--docs:start-->\n${markup}<!--docs:end-->\n`);

// Reads and renders the documents. `addAsset(name, content)` stores a picture
// beside the documents and gives its address; `integrations` is the data of
// site/data/integrations.json, whose rows that are not public leave out their
// documents (leftOutPagesOf).
export function readDocuments({ docs, sourceUrl = '', addAsset, integrations = [] }) {
  const leftOutMap = leftOutPagesOf(integrations);
  if (!docs || !existsSync(join(docs, 'README.md'))) {
    throw new Error(`No documents at ${docs}: set HOMESM_DOCS to the main project's docs folder, or leave it unset for the public stand-in tests/fixture/docs`);
  }
  sourceUrl = sourceUrl.replace(/\/+$/, '');
  const docUrl = (rel) => {
    if (rel === 'README.md') return '/docs/';
    const name = rel.replace(/\.md$/, '');
    return name.endsWith('/README') ? `/docs/${name.slice(0, -'/README'.length)}/` : `/docs/${name}/`;
  };
  const top = readdirSync(docs).filter((name) => name.endsWith('.md'));
  top.sort((a, b) => {
    const [ia, ib] = [TOP_ORDER.indexOf(a), TOP_ORDER.indexOf(b)];
    return (ia < 0 ? TOP_ORDER.length : ia) - (ib < 0 ? TOP_ORDER.length : ib) || a.localeCompare(b);
  });
  const inFolder = (folder) =>
    walk(join(docs, folder))
      .filter((file) => file.endsWith('.md'))
      .map((file) => toPosix(relative(docs, file)));
  const pages = [...top, ...FOLDERS.flatMap(([folder]) => inFolder(folder))].filter((rel) => !leftOutMap.has(rel)).map((rel) => ({ rel, url: docUrl(rel) }));
  const leftOutPages = [...leftOutMap.keys()].filter((rel) => existsSync(join(docs, rel)));
  const pageByRel = new Map(pages.map((page) => [page.rel, page]));
  const leftOut = readdirSync(docs, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !FOLDERS.some(([folder]) => folder === entry.name))
    .map((entry) => entry.name);

  // Where a link in a document goes on the site.
  const resolveHref = (href, rel) => {
    if (href.startsWith('#')) return { href };
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href)?.[1].toLowerCase();
    if (scheme === 'http' || scheme === 'https') return { href, external: true };
    if (scheme === 'mailto') return { href };
    if (scheme) return { path: href };
    const [path, ...rest] = href.split('#');
    const anchor = rest.length ? `#${rest.join('#')}` : '';
    let target;
    try {
      target = posix.normalize(posix.join(posix.dirname(rel), decodeURIComponent(path)));
    } catch {
      return { path: href };
    }
    const page = pageByRel.get(target) ?? pageByRel.get(posix.join(target, 'README.md'));
    if (page) return { href: page.url + anchor };
    const repoPath = posix.normalize(posix.join('docs', target));
    // A document left out on purpose is plain text, never a link elsewhere.
    if (leftOutMap.has(target)) return { path: repoPath };
    if (sourceUrl && !repoPath.startsWith('..')) return { href: `${sourceUrl}/blob/main/${repoPath}`, external: true };
    return { path: repoPath };
  };

  const md = new MarkdownIt({ html: false, linkify: false, typographer: false });
  // The one piece of HTML a document may hold: an address inside a page,
  // <a id="name"></a>, for a link that leads to no heading.
  md.inline.ruler.before('autolink', 'address', (state, silent) => {
    const found = /^<a id="([a-z][a-z0-9-]*)"><\/a>/.exec(state.src.slice(state.pos, state.posMax));
    if (!found) return false;
    if (!silent) state.push('address', 'a', 0).attrs = [['id', found[1]]];
    state.pos += found[0].length;
    return true;
  });
  md.renderer.rules.address = (tokens, idx) => `<a id="${esc(tokens[idx].attrGet('id'))}"></a>`;
  const codeBlock = (content, lang) => `<pre tabindex="0"><code${lang ? ` class="language-${esc(lang)}"` : ''}>${esc(content)}</code></pre>\n`;
  md.renderer.rules.fence = (tokens, idx, options, env) => {
    const lang = tokens[idx].info.trim().split(/\s+/)[0];
    return lang === 'mermaid' ? diagramBlock(tokens, idx, env) : codeBlock(tokens[idx].content, lang);
  };
  md.renderer.rules.code_block = (tokens, idx) => codeBlock(tokens[idx].content, '');
  md.renderer.rules.table_open = () => '<div class="table-wrap" role="group" aria-label="Table" tabindex="0"><table>\n';
  md.renderer.rules.table_close = () => '</table></div>\n';
  // A picture kept beside the documents is copied; one on another host is not loaded.
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const src = token.attrGet('src') ?? '';
    if (env.notes) throw new Error(`${env.notes}: the picture ${src} in the release notes; they hold no picture`);
    const alt = self.renderInlineAsText(token.children ?? [], options, env);
    if (!/^([a-z][a-z0-9+.-]*:|\/)/i.test(src)) {
      let file;
      try {
        file = resolve(docs, posix.dirname(env.rel), decodeURIComponent(src.split('#')[0]));
      } catch {
        file = '';
      }
      if (file && file.startsWith(resolve(docs) + sep) && existsSync(file)) {
        const url = addAsset(`docs/${toPosix(relative(docs, file)).replaceAll('/', '-')}`, readFileSync(file));
        return `<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy">`;
      }
    }
    return `<span class="repo-path" title="A picture that is not on this site">${esc(alt || src)}</span>`;
  };
  md.core.ruler.push('site', (state) => {
    const { env, tokens } = state;
    const seen = new Map();
    let headers = [];
    let column = 0;
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type === 'heading_open') {
        const inline = tokens[i + 1];
        const base = slug(inline.content);
        const n = seen.get(base) ?? 0;
        seen.set(base, n + 1);
        const id = n ? `${base}-${n}` : base;
        if (id) token.attrSet('id', id);
        const text = (inline.children ?? [])
          .filter((child) => child.type === 'text' || child.type === 'code_inline')
          .map((child) => child.content)
          .join('');
        env.headings?.push({ level: Number(token.tag.slice(1)), id, text });
      }
      // A column headed "Simplicity" holds ranks from 1, the simplest, to 5:
      // each is drawn as a mark that goes from green to orange.
      if (token.type === 'table_open') headers = [];
      if (token.type === 'tr_open') column = 0;
      if (token.type === 'th_open') headers.push(tokens[i + 1].content.trim());
      if (token.type === 'td_open') {
        const cell = tokens[i + 1];
        const rank = headers[column++] === 'Simplicity' ? /^[1-5]$/.exec(cell.content.trim())?.[0] : '';
        if (rank) {
          const open = new state.Token('html_inline', '', 0);
          open.content = `<span class="rank rank-${rank}">`;
          const close = new state.Token('html_inline', '', 0);
          close.content = '</span>';
          cell.children = [open, ...cell.children, close];
        }
      }
      // Column alignment as a class: the site allows no inline styles.
      if (token.type === 'th_open' || token.type === 'td_open') {
        const align = /text-align:\s*(left|center|right)/.exec(token.attrGet('style') ?? '')?.[1];
        token.attrs = (token.attrs ?? []).filter(([name]) => name !== 'style');
        if (align) token.attrJoin('class', `align-${align}`);
      }
      if (token.type !== 'inline' || !token.children) continue;
      const open = [];
      for (const child of token.children) {
        if (child.type === 'link_open') {
          const href = child.attrGet('href') ?? '';
          // The release notes link to the site's own pages, from its root.
          if (env.notes && !/^(\/(?![/\\])|#)/.test(href)) throw new Error(`${env.notes}: the link ${href} does not lead to a page of this site, from its root; the release notes link only to the site's own pages`);
          const to = env.notes ? { href } : resolveHref(href, env.rel);
          open.push(Boolean(to.href));
          if (to.href) {
            child.attrSet('href', to.href);
            if (to.external) child.attrSet('rel', 'external noopener noreferrer');
          } else {
            child.tag = 'span';
            child.attrs = [
              ['class', 'repo-path'],
              ['title', `In the HomeSM repository: ${to.path}`],
            ];
          }
        } else if (child.type === 'link_close' && !open.pop()) {
          child.tag = 'span';
        }
      }
    }
  });

  for (const page of pages) {
    page.source = readText(join(docs, page.rel));
    const env = { rel: page.rel, headings: [] };
    page.html = md.render(page.source, env);
    page.headings = env.headings;
    page.title = env.headings.find((heading) => heading.level === 1)?.text ?? page.rel.replace(/\.md$/, '');
  }

  // The list of documents beside every document.
  const navLabel = (page) => {
    if (page.rel === 'README.md') return 'Start here';
    if (page.rel.endsWith('/README.md')) return 'Overview';
    if (!page.rel.startsWith('modules/')) return page.title;
    const short = page.title.replace(/^The /, '').replace(/ module$/, '');
    return short.charAt(0).toUpperCase() + short.slice(1);
  };
  const sortKey = (label) => label.replace(/^The /, '');
  const byLabel = (a, b) => Number(b.rel.endsWith('README.md')) - Number(a.rel.endsWith('README.md')) || sortKey(a.label).localeCompare(sortKey(b.label), 'en', { sensitivity: 'base' });
  const groups = [
    { title: 'The system', pages: pages.filter((page) => !page.rel.includes('/')).map((page) => ({ rel: page.rel, url: page.url, label: navLabel(page) })) },
    ...FOLDERS.map(([folder, title]) => {
      const order = LISTED_WITH.get(folder)?.map((rel) => (rel.startsWith('modules/') ? rel : `${folder}/${rel}`));
      const place = (page) => (order?.includes(page.rel) ? order.indexOf(page.rel) : Infinity);
      return {
        title,
        pages: pages
          .filter((page) => (page.rel.startsWith(`${folder}/`) && !listedElsewhere.has(page.rel)) || order?.includes(page.rel))
          .map((page) => ({ rel: page.rel, url: page.url, label: navLabel(page) }))
          .sort((a, b) => (place(a) === place(b) ? byLabel(a, b) : place(a) - place(b))),
      };
    }),
  ].filter((group) => group.pages.length);
  // The whole list folds away on a narrow screen; inside it, the group of the
  // page being read is open and the others open when chosen. No script is used.
  const docsNav = (current) => html`<nav class="docs-nav" aria-label="Docs pages">
<details class="all">
<summary>All docs pages</summary>
${groups.map(
  (group) => html`<details class="group"${raw(group.pages.some((page) => page.rel === current.rel) ? ' open' : '')}>
<summary>${group.title}</summary>
<ul>
${group.pages.map((page) => html`<li><a href="${page.url}"${raw(page.rel === current.rel ? ' aria-current="page"' : '')}>${page.label}</a></li>\n`)}</ul>
</details>
`,
)}</details>
</nav>`;

  // The body of a document's page: the title, "On this page" (the parts of
  // a document with three or more), the text, a link back to the title, and
  // where the document comes from. On a narrow screen "On this page" is a
  // closed list under the title; on a wide one (docs.css) it stands open in
  // a column of its own at the end of the line and stays in view while the
  // text scrolls, its title a line of its own (toc-title) in place of the
  // summary.
  const docBody = (page) => {
    const sections = page.headings.filter((heading) => heading.level === 2 && heading.id);
    const title = page.headings.find((heading) => heading.level === 1 && heading.id);
    const toc =
      sections.length < 3
        ? ''
        : html`<nav class="toc" aria-label="On this page">\n<p class="toc-title" aria-hidden="true">On this page</p>\n<details>\n<summary>On this page</summary>\n<ul>\n${sections.map((heading) => html`<li><a href="#${heading.id}">${heading.text}</a></li>\n`)}</ul>\n</details>\n</nav>\n`.value;
    const end = page.html.indexOf('</h1>');
    const markup = end < 0 ? `${toc}<div class="doc-body">\n${page.html}</div>\n` : `${page.html.slice(0, end + 5)}\n${toc}<div class="doc-body">${page.html.slice(end + 5)}</div>\n`;
    return html`<div class="wrap docs-layout">
${docsNav(page)}
<article class="doc" id="_doc" tabindex="-1">
${inDocs(markup)}${title && sections.length >= 3 ? html`<p class="doc-top"><a href="#${title.id}">Back to the top</a></p>\n` : ''}<p class="doc-source">This page is <code>docs/${page.rel}</code> in the HomeSM repository.${page.html.includes('class="repo-path"') ? ' A name with a dotted line under it is a file there that is not on this site.' : ''}${page.rel === 'remote-access/remote-link.md' ? raw(' What the service costs is on the page <a href="/remote-link/">HomeSM Remote Link</a>, its privacy and its terms are on <a href="/about/#remote-link">About</a>.') : ''}</p>
</article>
</div>`;
  };

  // Release notes in Markdown, held to the notes' own rules (env.notes).
  const renderNotes = (text, name) => raw(text ? md.render(text, { notes: name }) : '');

  return { pages, pageByRel, leftOut, leftOutPages, md, codeBlock, docBody, renderNotes };
}
