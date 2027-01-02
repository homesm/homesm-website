// What the site says to search engines, by site.json's index.
//
// closed (the default): every page carries the five noindex words, as
// headers.json's X-Robots-Tag does for every response, and robots.txt is
// site/robots.txt, which forbids everything.
//
// open: every page carries "index, follow" and its canonical address, but for
// /404.html and the pages outside the preview gate (/signed-in/), which keep
// the five words; robots.txt allows every crawler, AI bots too, and names the
// sitemap; sitemap.xml lists every indexable page with its other languages;
// llms.txt is a short guide to the site for AI assistants; and the first page
// of each language says in structured data what HomeSM is.

import { esc, raw } from './html.mjs';

const LICENCE = 'https://www.apache.org/licenses/LICENSE-2.0';
const REPOSITORY = 'https://github.com/homesm/homesm';
// The systems of a release, by the last word or words of its files' platforms.
const SYSTEMS = [[/-linux-/, 'Linux'], [/-windows/, 'Windows'], [/-macos/, 'macOS'], [/-android/, 'Android']];
const systemsOf = (release) => SYSTEMS.filter(([platform]) => release.files.some((file) => platform.test(file.platform))).map(([, name]) => name);

export const INDEX_WORDS = 'index, follow';
export const NOINDEX_WORDS = 'noindex, nofollow, noarchive, nosnippet, noimageindex';

// The words of a page's robots meta tag.
export const robotsFor = ({ index, outsidePrefixes }) => (url) => {
  if (index !== 'open') return NOINDEX_WORDS;
  if (url === '/404.html' || outsidePrefixes.some((prefix) => url.startsWith(prefix))) return NOINDEX_WORDS;
  return INDEX_WORDS;
};

// robots.txt when index is open.
export const openRobots = (origin) => `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;

// sitemap.xml: entries are { url, alternates: [{ tag, href }] }, with
// addresses from the site's root; the alternates of a page in more than one
// language, x-default included.
export const sitemap = (origin, entries) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries
    .map(
      ({ url, alternates }) =>
        `<url>\n<loc>${esc(origin + url)}</loc>\n${alternates.map((alternate) => `<xhtml:link rel="alternate" hreflang="${esc(alternate.tag)}" href="${esc(origin + alternate.href)}"/>\n`).join('')}</url>\n`,
    )
    .join('')}</urlset>\n`;

// The structured data of a language's first page (schema.org, as JSON-LD):
// who HomeSM is, this site, and the app with its version, systems, licence
// and price. A browser runs none of it: the type makes it data, which the
// response policy does not concern. Nothing on any other page.
export const structuredData = (ctx, { description, image }) => {
  const { site, data } = ctx;
  if (ctx.page.path !== '/' || ctx.robots !== INDEX_WORDS) return '';
  const home = `${site.origin}/`;
  const maker = { '@id': `${home}#homesm` };
  const release = site.release.published ? data.release : undefined;
  const graph = [
    { '@type': 'Organization', ...maker, name: 'HomeSM', url: home, logo: ctx.absolute(ctx.asset('icon.svg')), sameAs: site.social.map((entry) => entry.url) },
    { '@type': 'WebSite', '@id': `${home}#website`, name: 'HomeSM', url: home, publisher: maker },
    {
      '@type': 'SoftwareApplication',
      '@id': `${home}#app`,
      name: 'HomeSM',
      description,
      url: ctx.absolute(ctx.page.url),
      ...(image ? { image } : {}),
      applicationCategory: 'HomeApplication',
      ...(release ? { operatingSystem: systemsOf(release).join(', '), softwareVersion: release.version, downloadUrl: ctx.absolute(ctx.href('/download/')) } : {}),
      license: LICENCE,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      publisher: maker,
    },
  ];
  return raw(`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>\n`);
};

// llms.txt (https://llmstxt.org): the site for AI assistants in one short
// Markdown file, made of the English pages search engines may index. entries
// are { url, title, description }; what stands under "Optional" can be left
// out by a reader with little room.
const FIRST_DOCUMENTS = ['/docs/', '/docs/running/', '/docs/vision/', '/docs/architecture/'];
export const llmsText = ({ site, release, entries, languages }) => {
  const inline = (text) => text.replace(/\s+/g, ' ').replace(/[[\]]/g, '\\$&').trim();
  const link = ({ url, title }, description) => `- [${inline(title.replace(/ · HomeSM( docs)?$/, ''))}](${site.origin}${url})${description ? `: ${inline(description)}` : ''}`;
  const home = entries.find((entry) => entry.url === '/');
  const under = (start) => entries.filter((entry) => entry.url.startsWith(start));
  const documents = under('/docs/');
  const first = FIRST_DOCUMENTS.flatMap((url) => documents.filter((entry) => entry.url === url));
  const notes = under('/releases/');
  const pages = entries.filter((entry) => entry !== home && !documents.includes(entry) && !notes.includes(entry));
  const published = site.release.published ? ` The current version is ${release.version}, for ${systemsOf(release).join(', ')}.` : '';
  const part = (title, lines) => (lines.length ? `\n## ${title}\n\n${lines.join('\n')}\n` : '');
  return `# HomeSM\n\n${home ? `> ${inline(home.description)}\n\n` : ''}HomeSM is a smart home app that runs in the home itself. It is free and open source under the Apache-2.0 licence.${published}${languages > 1 ? ` The pages of this site are in ${languages} languages; this list names the English ones, and every page links to its other languages.` : ''}\n${part('Pages', pages.map((entry) => link(entry, entry.description)))}${part('Documents', first.map((entry) => link(entry, entry.url === '/docs/' ? entry.description : '')))}${part('Source code', [`- [HomeSM on GitHub](${REPOSITORY}): the source code, the documents as Markdown and every release`])}${part('Optional', [...notes, ...documents.filter((entry) => !first.includes(entry))].map((entry) => link(entry)))}`;
};
