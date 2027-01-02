// The release notes are one file, site/releases.md, and the pages under
// /releases/ are made from it. Its headings are its structure:
//
//   # Release notes                the page /releases/, with the text under it
//   ## HomeSM                      HomeSM's versions, the newest first:
//   ### 0.1.0                        the page /releases/0.1.0/
//   ## HomeSM Remote Link servers  the page /releases/servers/, for the programs
//                                  of the service's servers, the newest version of
//                                  each program before its older ones:
//   ### homesm-relay 0.1.0           its part #homesm-relay-0.1.0 there
//
// A part may have a text under its heading. An entry holds text, lists, code
// and links to the site's own pages; it holds no heading and no picture. A
// version without an entry has its notes on GitHub: the newest release is
// listed on /releases/ with the address of its page there. The
// address of a version's page ends with a slash: the host in front of the
// site takes an address whose last part holds a dot for a file.

import MarkdownIt from 'markdown-it';
import { html } from './html.mjs';
import { readText } from './files.mjs';

export const RELEASE_PARTS = { home: 'HomeSM', servers: 'HomeSM Remote Link servers' };
export const SERVER_PROGRAMS = ['homesm-relay', 'homesm-fetch'];
// A version as HomeSM's release tool takes it (tools/release/lib.mjs there).
export const VERSION = /^\d{1,9}\.\d{1,9}\.\d{1,9}(-[0-9A-Za-z.-]+)?$/;

// The order of two versions, as semantic versions have it: below 0 when a
// comes before b. A version with a pre-release part comes before the same
// version without one.
export const compareVersions = (a, b) => {
  const split = (version) => {
    const dash = version.indexOf('-');
    return { core: (dash < 0 ? version : version.slice(0, dash)).split('.').map(Number), pre: dash < 0 ? [] : version.slice(dash + 1).split('.') };
  };
  const [x, y] = [split(a), split(b)];
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] - y.core[i];
  if (!x.pre.length || !y.pre.length) return y.pre.length - x.pre.length;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    if (i >= x.pre.length) return -1;
    if (i >= y.pre.length) return 1;
    const [p, q] = [x.pre[i], y.pre[i]];
    const [np, nq] = [/^\d+$/.test(p), /^\d+$/.test(q)];
    if (np && nq && Number(p) !== Number(q)) return Number(p) - Number(q);
    if (np !== nq) return np ? -1 : 1;
    if (!np && p !== q) return p < q ? -1 : 1;
  }
  return 0;
};

// Reads the release notes and holds them to the structure above. Throws, with
// the line, at the first thing that does not keep to it.
export function readReleases(file, name = 'site/releases.md') {
  const source = readText(file);
  const lines = source.split('\n');
  const tokens = new MarkdownIt({ html: false }).parse(source, {});
  const headings = [];
  tokens.forEach((token, i) => {
    if (token.type === 'heading_open') headings.push({ level: Number(token.tag.slice(1)), text: tokens[i + 1].content.trim(), from: token.map[0], to: token.map[1] });
  });
  const refuse = (heading, message) => {
    throw new Error(`${name}${heading ? `, line ${heading.from + 1}` : ''}: ${message}`);
  };
  const textAfter = (i) => lines.slice(headings[i].to, headings[i + 1]?.from ?? lines.length).join('\n').trim();
  const parts = `"## ${RELEASE_PARTS.home}" and "## ${RELEASE_PARTS.servers}"`;
  if (headings[0]?.level !== 1 || lines.slice(0, headings[0].from).join('').trim()) refuse(null, 'it starts with its title, a heading of level 1');
  const notes = {
    title: headings[0].text,
    intro: textAfter(0),
    home: { title: RELEASE_PARTS.home, intro: '', entries: [] },
    servers: { title: RELEASE_PARTS.servers, intro: '', entries: [] },
  };
  if (!notes.intro) refuse(headings[0], 'the title has no text under it');
  let part = null;
  headings.forEach((heading, i) => {
    if (i === 0) return;
    if (heading.level === 1) refuse(heading, 'a second title');
    if (heading.level === 2) {
      const next = !part ? notes.home : part === notes.home ? notes.servers : null;
      if (!next || heading.text !== next.title) refuse(heading, `"${heading.text}": the parts are ${parts}, in this order`);
      part = next;
      part.intro = textAfter(i);
      return;
    }
    if (heading.level > 3) refuse(heading, `"${heading.text}": an entry holds no heading`);
    if (!part) refuse(heading, `"${heading.text}" stands before the first part`);
    const body = textAfter(i);
    if (!body) refuse(heading, `"${heading.text}" has no text`);
    if (part === notes.home) {
      if (!VERSION.test(heading.text)) refuse(heading, `"${heading.text}" is not a version of HomeSM, such as 0.1.0`);
      part.entries.push({ version: heading.text, url: `/releases/${heading.text}/`, body });
    } else {
      const m = /^(\S+) (\S+)$/.exec(heading.text);
      if (!m || !SERVER_PROGRAMS.includes(m[1]) || !VERSION.test(m[2])) refuse(heading, `"${heading.text}" is not a program of the servers with its version, such as "${SERVER_PROGRAMS[0]} 0.1.0": the programs are ${SERVER_PROGRAMS.join(' and ')}`);
      part.entries.push({ program: m[1], version: m[2], id: `${m[1]}-${m[2]}`, body });
    }
    // The newest first, and each version once: for the servers, among the entries of one program.
    const before = part.entries.slice(0, -1).filter((entry) => entry.program === part.entries.at(-1).program).at(-1);
    const order = before ? compareVersions(before.version, part.entries.at(-1).version) : 1;
    if (order === 0) refuse(heading, `"${heading.text}" is there twice`);
    if (order < 0) refuse(heading, `"${heading.text}" stands after ${before.version}: the newest version comes first`);
  });
  if (part !== notes.servers) refuse(null, `the parts are ${parts}, in this order`);
  if (!notes.home.entries.length) refuse(null, `"## ${RELEASE_PARTS.home}" has no version`);
  for (const program of SERVER_PROGRAMS) {
    if (!notes.servers.entries.some((entry) => entry.program === program)) refuse(null, `"## ${RELEASE_PARTS.servers}" has no entry of ${program}`);
  }
  return notes;
}

// The pages of the release notes: /releases/, a page for each version of
// HomeSM, and the page of the servers' programs. `render` turns a text of the
// notes into HTML (an html result); `release` is the newest release as
// release-index.mjs gives it. Each page is { url, title, description, body }.
export function releasePages(notes, render, release) {
  const onGithub = release?.released && release.notes && !notes.home.entries.some((entry) => entry.version === release.version);
  const allNotes = html`<p class="aside"><a href="/releases/">All release notes</a></p>`;
  const serversUrl = '/releases/servers/';
  return [
    {
      url: '/releases/',
      title: `${notes.title} · HomeSM`,
      description: 'What is new in each version of HomeSM and in the programs of HomeSM Remote Link\'s servers.',
      body: html`<h1>${notes.title}</h1>
${render(notes.intro)}<h2 id="homesm">${notes.home.title}</h2>
${render(notes.home.intro)}<ul>
${onGithub ? html`<li><a href="${release.notes}" rel="external noopener noreferrer">HomeSM ${release.version}</a></li>\n` : ''}${notes.home.entries.map((entry) => html`<li><a href="${entry.url}">HomeSM ${entry.version}</a></li>\n`)}</ul>
<h2 id="servers">${notes.servers.title}</h2>
${render(notes.servers.intro)}<ul>
${notes.servers.entries.map((entry) => html`<li><a href="${serversUrl}#${entry.id}">${entry.program} ${entry.version}</a></li>\n`)}</ul>`,
    },
    ...notes.home.entries.map((entry) => ({
      url: entry.url,
      title: `HomeSM ${entry.version} · ${notes.title}`,
      description: `What is new in HomeSM ${entry.version}.`,
      body: html`<h1>HomeSM ${entry.version}</h1>
${render(entry.body)}${allNotes}`,
    })),
    {
      url: serversUrl,
      title: `${notes.servers.title} · ${notes.title}`,
      description: 'What is new in the programs of HomeSM Remote Link\'s servers.',
      body: html`<h1>${notes.title}: ${notes.servers.title}</h1>
${render(notes.servers.intro)}${notes.servers.entries.map((entry) => html`<h2 id="${entry.id}">${entry.program} ${entry.version}</h2>\n${render(entry.body)}`)}${allNotes}`,
    },
  ];
}
