// Opens an English page in the visitor's language, before anything of it is
// drawn. A page that exists in several languages loads it in its head, after
// its hreflang links, which name the languages and their addresses.
//
// The visitor's language is the one chosen on this site (site.js keeps it as
// 'lang'), else the first of the browser's languages that the site has. An
// English page moves on to the same page in it, with the query and the hash;
// a page whose address names a language is never left. Nothing is sent and
// nothing is kept here. Where the browser keeps nothing, a choice of English
// would be forgotten and undone at once, so the page stays, and site.js
// offers the language in a line (data-lang-wanted), as it does on a page in
// another language than the visitor's.
(function () {
  'use strict';
  var root = document.documentElement;
  var pages = Array.prototype.slice.call(document.querySelectorAll('link[rel="alternate"][hreflang]'));
  // Codes of a language the site has under another one.
  var SAME = { no: 'nb', nn: 'nb', iw: 'he' };
  var tagOf = function (page) {
    return page.getAttribute('hreflang').toLowerCase();
  };
  // de-AT is de, zh-TW and zh-HK are the site's Chinese.
  var primary = function (tag) {
    var first = tag.split('-')[0];
    return SAME[first] || first;
  };
  var pageIn = function (tag) {
    var asked = (tag || '').toLowerCase();
    return (
      pages.filter(function (page) {
        return tagOf(page) === asked;
      })[0] ||
      pages.filter(function (page) {
        return primary(tagOf(page)) === primary(asked);
      })[0]
    );
  };

  var chosen = null;
  var keeps = false;
  try {
    chosen = localStorage.getItem('lang');
    if (chosen === null) {
      localStorage.setItem('lang', '');
      keeps = localStorage.getItem('lang') === '';
      localStorage.removeItem('lang');
    } else keeps = true;
  } catch (error) {
    // Storage is not available: the page stays.
  }

  var asked = (chosen ? [chosen] : []).concat(navigator.languages && navigator.languages.length ? navigator.languages : navigator.language);
  var wanted;
  for (var i = 0; i < asked.length && !wanted; i++) wanted = pageIn(asked[i]);
  if (!wanted) return;
  root.setAttribute('data-lang-wanted', wanted.getAttribute('hreflang'));
  var path = new URL(wanted.href).pathname;
  if (root.lang !== 'en' || !keeps || path === location.pathname) return;
  // The browser goes on reading this page until the other one answers.
  root.hidden = true;
  location.replace(path + location.search + location.hash);
})();
