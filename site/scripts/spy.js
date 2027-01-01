// Where the reader is, for a page with a row of links to its own parts (the
// features page): [data-spy] holds links to headings of the page; the link
// of the part under a line a third down the window gets aria-current="true",
// and a row that scrolls sideways brings it into view.
(function () {
  'use strict';
  if (!window.IntersectionObserver) return;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  Array.prototype.slice.call(document.querySelectorAll('[data-spy]')).forEach(function (nav) {
    var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
    var parts = new Map();
    links.forEach(function (link) {
      var heading = document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));
      var part = heading && (heading.closest('section') || heading);
      if (part) parts.set(part, link);
    });
    if (!parts.size) return;
    var row = nav.querySelector('ul') || nav;
    var current = null;
    var mark = function (link) {
      if (link === current) return;
      if (current) current.removeAttribute('aria-current');
      current = link;
      if (!link) return;
      link.setAttribute('aria-current', 'true');
      // Sideways only: the page itself does not move.
      var a = row.getBoundingClientRect();
      var b = link.getBoundingClientRect();
      if (b.left < a.left || b.right > a.right) row.scrollBy({ left: (b.left + b.right - a.left - a.right) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
    };
    var inside = new Set();
    var watch = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) inside.add(entry.target);
          else inside.delete(entry.target);
        });
        var found = null;
        parts.forEach(function (link, part) {
          if (!found && inside.has(part)) found = link;
        });
        mark(found);
      },
      { rootMargin: '-33% 0px -66% 0px' },
    );
    parts.forEach(function (_, part) {
      watch.observe(part);
    });
  });
})();
