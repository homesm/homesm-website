// The frame around every page: the head, the skip link, the header, the
// main part and the footer. The build calls it with the page's ctx and what
// the page rendered; a page never calls it itself.
//
//   layout(ctx, { title, description, body, bodyClass, skipTo })
//
// What the head carries comes from ctx: the language and direction, the
// canonical address, the other languages of a page that has them (hreflang,
// with x-default for English), the robots tag (tools/lib/search.mjs),
// the icon, the shared style sheet and the page's own after it when its body
// class names one (ctx.sheets), theme.js as a blocking script and the page's
// other scripts deferred (ctx.scripts), and the Open Graph tags. A page in
// several languages loads language.js too, blocking, after the hreflang links
// it reads and before the style sheets, so that nothing is drawn twice. The
// first page of a language carries the structured data of tools/lib/search.mjs.

import { html } from '../../tools/lib/html.mjs';
import { structuredData } from '../../tools/lib/search.mjs';
import { footer } from './footer.mjs';
import { header } from './header.mjs';

export function layout(ctx, { title, description, body, bodyClass = '', skipTo = '_main' }) {
  const { locale, site, t } = ctx;
  if (!title || !description) throw new Error(`${ctx.page.path} in ${locale.tag}: a page has a title and a description`);
  const canonical = ctx.absolute(ctx.page.url);
  // The social picture, on the pages behind the preview gate: a page outside
  // it (/signed-in/) holds in its own folder only what it loads.
  const behindGate = ctx.asset('icon.svg').startsWith('/assets/');
  const ogImage = behindGate && ctx.hasAsset('img/og.png') ? ctx.absolute(ctx.asset('img/og.png')) : '';
  return `<!doctype html>
${html`<html lang="${locale.tag}" dir="${locale.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${ctx.robots}">
<meta name="color-scheme" content="light dark">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${canonical}">
${ctx.hreflang.map((alternate) => html`<link rel="alternate" hreflang="${alternate.tag}" href="${ctx.absolute(alternate.href)}">
`)}<meta property="og:type" content="website">
<meta property="og:site_name" content="HomeSM">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
${ogImage ? html`<meta property="og:image" content="${ogImage}">\n` : ''}${structuredData(ctx, { description, image: ogImage })}<link rel="icon" href="${ctx.asset('icon.svg')}" type="image/svg+xml">
${ctx.scripts.language ? html`<script src="${ctx.scripts.language}"></script>\n` : ''}${ctx.sheets(bodyClass).map((href) => html`<link rel="stylesheet" href="${href}">\n`)}${ctx.scripts.blocking.map((src) => html`<script src="${src}"></script>\n`)}${ctx.scripts.deferred.map((src) => html`<script src="${src}" defer></script>\n`)}</head>
<body${bodyClass ? html` class="${bodyClass}"` : ''}>
<a class="skip" href="#${skipTo}">${t('common.site.skip')}</a>
${header(ctx)}
${ctx.offers ? html`<div class="lang-offer" data-lang-offer="${ctx.offers}" hidden></div>\n` : ''}<main id="_main" tabindex="-1">
${body}
</main>
${footer(ctx)}
</body>
</html>
`}`;
}
