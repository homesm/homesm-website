// The site's footer: the mark with the site's one line and what the name
// HomeSM stands for, HomeSM's own places (site.json's social), three short
// columns of links, the language button (it opens the header's one list of
// languages), what HomeSM is and the trademark line. It gives no address to
// write to: the project is on GitHub.

import { html, nt } from '../../tools/lib/html.mjs';
import { current, languageButton } from './header.mjs';
import { icon } from './icon.mjs';
import { brand } from './logo.mjs';

export function footer(ctx) {
  const { t } = ctx;
  const link = (path, key) => html`<li><a href="${ctx.href(path)}"${current(ctx, path)}>${t(`common.footer.${key}`)}</a></li>\n`;
  const out = (href, key) => html`<li><a href="${href}" rel="external noopener noreferrer">${t(`common.footer.${key}`)}</a></li>\n`;
  const column = (key, items) => html`<nav class="footer-column" aria-label="${t(`common.footer.${key}`)}">
<h2 class="footer-heading">${t(`common.footer.${key}`)}</h2>
<ul>
${items}</ul>
</nav>
`;
  const languages = ctx.languages.length < 2 ? '' : html`<p class="footer-languages">${languageButton(ctx, 'footer-lang')}</p>
`;
  return html`<footer class="site-footer">
<div class="wrap">
<div class="footer-top">
<div class="footer-brand">
${brand(ctx)}
<p class="footer-tagline">${t('common.footer.tagline')}</p>
<p class="footer-name">${t.html('common.site.meaning', { parts: { product: nt('HomeSM'), name: nt('Home Smart Manager') } })}</p>
<ul class="footer-social" translate="no">
${ctx.site.social.map((place) => html`<li><a class="icon-button" href="${place.url}" rel="external noopener noreferrer" title="${place.name}">${icon(place.icon, { label: place.name })}</a></li>\n`)}</ul>
</div>
<div class="footer-columns">
${column('product', [link('/features/', 'features'), link('/compare/', 'compare'), link('/download/', 'download'), link('/install/', 'install'), link('/releases/', 'releases')])}${column('explore', [link('/demo/', 'demo'), link('/marketplace/', 'marketplace'), link('/docs/', 'docs'), link('/remote-link/', 'remoteLink')])}${column('project', [link('/about/', 'about'), out(ctx.site.source.url, 'github')])}</div>
</div>
<div class="footer-bottom">
${languages}<div class="footer-lines">
<p>${t.html('common.footer.provided', { parts: { product: nt('HomeSM') } })}</p>
<p>${t('common.footer.trademarks')}</p>
</div>
</div>
</div>
</footer>`;
}
