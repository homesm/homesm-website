// The site's header: the logo and name, the main links, the GitHub mark, the
// language button, the light/dark switch and the Download button; and the
// page's one list of languages.
//
// From 1100 px the links stand in the header's line, centred between the
// name and the tools. Below that, and wherever site.js finds that a long
// language's links would not fit, they fold into one popover, a sheet that
// slides from the top with its own close button, and a language button and
// GitHub at its foot. The live demo's link then stands in the header's line
// as well, so a phone shows it at once; while the sheet is open the page behind it is inert. The languages are written once
// on a page, in the popover #lang-menu, which the header's globe, the
// sheet's language button and the footer's language button all open
// (popovertarget). Both are popover elements with plain links, so they work
// without JavaScript; the theme switch is shown by site.js.

import { html, nt } from '../../tools/lib/html.mjs';
import { icon } from './icon.mjs';
import { brand } from './logo.mjs';

// Each link with its text; the footer's column shares Compare's.
export const MAIN_NAV = [
  ['/', 'common.nav.home'],
  ['/features/', 'common.nav.features'],
  ['/compare/', 'common.footer.compare'],
  ['/download/', 'common.nav.download'],
  ['/marketplace/', 'common.nav.marketplace'],
  ['/demo/', 'common.nav.demo'],
  ['/docs/', 'common.nav.docs'],
];
// The one link that stands out among them: trying HomeSM.
const HIGHLIGHTED = '/demo/';
// The one that stands among them only in the sheet: in the header's line the
// Download button is beside them.
const BUTTON_TOO = '/download/';
const linkClass = (path) => (path === HIGHLIGHTED ? html` class="nav-lit"` : path === BUTTON_TOO ? html` class="nav-sheet"` : '');

// aria-current on the page itself; a class on a link whose part of the site
// the page is in (a document under /docs/).
export const current = (ctx, path) => {
  if (ctx.page.path === path) return html` aria-current="page"`;
  if (path !== '/' && ctx.page.path.startsWith(path)) return html` class="in-section"`;
  return '';
};

// The page's one list of languages: the live languages as links to this
// page in each, in a popover, in the alphabetical order of their names in
// English. Each name keeps its own language and
// direction on a span inside its link, so the link itself stands at the
// start of the list's line in every language; under it, small, stands the
// language's name in English, unless it is the same. Nothing while only one
// language is live.
export function languageMenu(ctx) {
  if (ctx.languages.length < 2) return '';
  return html`<div id="lang-menu" class="lang-menu" popover>
<ul>
${[...ctx.languages].sort((a, b) => a.english.localeCompare(b.english, 'en')).map(
  (language) =>
    html`<li><a href="${language.href}" hreflang="${language.tag}"${language.current ? html` aria-current="true"` : ''} data-lang-link translate="no"><span class="lang-names"><span lang="${language.tag}" dir="${language.dir}">${language.name}</span>${language.english !== language.name ? html`<span class="lang-english" lang="en" dir="ltr">${language.english}</span>` : ''}</span></a></li>\n`,
)}</ul>
</div>
`;
}

// A button that opens the list of languages: the globe, the word
// "Language" and the page's language by its own name. The sheet's and the
// footer's; the header's globe is a round icon button.
export function languageButton(ctx, className) {
  if (ctx.languages.length < 2) return '';
  const here = ctx.languages.find((language) => language.current) ?? ctx.languages[0];
  return html`<button type="button" class="lang-switch ${className}" popovertarget="lang-menu">${icon('globe')}<span>${ctx.t('common.language.menu')}</span><span class="lang-current" lang="${here.tag}" dir="${here.dir}" translate="no">${here.name}</span></button>`;
}

export function header(ctx) {
  const { t } = ctx;
  const globe = ctx.languages.length < 2 ? '' : html`<button type="button" class="icon-button lang-button" popovertarget="lang-menu" aria-label="${t('common.language.menu')}">${icon('globe')}</button>\n`;
  return html`<header class="site-header">
<div class="wrap header-bar">
${brand(ctx)}
<div id="site-menu" class="site-menu" popover>
<div class="menu-head">
${brand(ctx)}
<button type="button" class="icon-button menu-close" popovertarget="site-menu" popovertargetaction="hide" aria-label="${t('common.nav.close')}">${icon('close')}</button>
</div>
<nav class="site-nav" aria-label="${t('common.nav.label')}">
<ul>
${MAIN_NAV.map(([path, key]) => html`<li${linkClass(path)}><a href="${ctx.href(path)}"${current(ctx, path)}>${t(key)}</a></li>\n`)}</ul>
</nav>
<div class="menu-foot">
${languageButton(ctx, 'menu-lang')}
<a class="lang-switch" href="${ctx.site.source.url}" rel="external noopener noreferrer">${icon('github')}${nt('GitHub')}</a>
</div>
</div>
<div class="header-tools">
<a class="header-demo" href="${ctx.href(ctx.site.demo?.status === 'available' ? '/demo/#open' : '/demo/')}"><span>${t('common.nav.demo')}</span></a>
<a class="icon-button header-github" href="${ctx.site.source.url}" rel="external noopener noreferrer">${icon('github', { label: t('common.nav.github') })}</a>
${globe}<button type="button" class="icon-button theme-toggle" data-theme-toggle aria-pressed="false" aria-label="${t('common.theme.dark')}" hidden>${icon('moon')}${icon('sun')}</button>
<a class="button small header-download" href="${ctx.href('/download/#platforms')}">${t('common.nav.download')}</a>
<button type="button" class="icon-button menu-button" popovertarget="site-menu" aria-label="${t('common.nav.menu')}">${icon('menu')}</button>
</div>
</div>
${languageMenu(ctx)}</header>`;
}
