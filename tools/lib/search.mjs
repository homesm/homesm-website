// What the site says to search engines, by site.json's index.
//
// closed (the default): every page carries the five noindex words, as
// headers.json's X-Robots-Tag does for every response, and robots.txt is
// site/robots.txt, which forbids everything.
//
// open: every page carries "index, follow" and its canonical address, but for
// /404.html and the pages outside the preview gate (/signed-in/), which keep
// the five words; robots.txt allows every crawler but the AI-training token
// and names the sitemap; sitemap.xml lists every indexable page with its
// other languages.

import { esc } from './html.mjs';

export const INDEX_WORDS = 'index, follow';
export const NOINDEX_WORDS = 'noindex, nofollow, noarchive, nosnippet, noimageindex';

// The words of a page's robots meta tag.
export const robotsFor = ({ index, outsidePrefixes }) => (url) => {
  if (index !== 'open') return NOINDEX_WORDS;
  if (url === '/404.html' || outsidePrefixes.some((prefix) => url.startsWith(prefix))) return NOINDEX_WORDS;
  return INDEX_WORDS;
};

// robots.txt when index is open.
export const openRobots = (origin) => `User-agent: *\nAllow: /\n\nUser-agent: __usage_ai-training\nDisallow: /\n\nSitemap: ${origin}/sitemap.xml\n`;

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
