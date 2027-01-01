// What every page needs, each part bound to data attributes and doing
// nothing on a page without them. Every page is complete without this file.
// It uses no library, sends nothing anywhere and keeps four things in the
// browser: 'theme', 'depth', 'lang' (the language chosen in the menu) and
// 'lang-offer' (its offer was dismissed). A behaviour only one page needs is
// a script of that page (demo.js, spy.js).
//
//   .site-header           folds the links into the menu where they do not
//                          fit (data-nav-fold); the page behind the open
//                          menu is inert
//   [data-theme-toggle]    the light/dark switch
//   [data-depth-switch]    the Simple / Technical switch: data-depth on <html>,
//                          every details.hood open or closed
//   [data-platform]        marked data-yours when it names the visitor's system
//   [data-platform-order]  moves its children marked data-yours first
//   [data-tabs]            tabs, with the arrow keys; the address's #panel
//                          chooses one; with a pause button in it
//                          (data-tabs-motion) they turn by themselves
//   details.fold           opened when the address names it (About's texts)
//   [data-copy]            copy buttons
//   [data-rail]            a row of cards that turns by itself, with its
//                          pause button
//   [data-in-view]         marked data-seen once it is well in view, for a
//                          picture that moves once then (the memory bar)
//   [data-load-script]     the script of a drawing (many-homes.js), fetched
//                          once it comes within a screen of the window
//   [data-lang-link]       a language of the menu: choosing it is remembered,
//                          and language.js follows it from then on
//   [data-lang-offer]      a line offering the visitor's own language, once
//   [data-film]            the films' Play buttons are shown; the first
//                          press fetches the films' player (data-player),
//                          which takes it from there (film-player.js)
(function () {
  'use strict';
  var root = document.documentElement;
  var store = {
    get: function (key) {
      try {
        return localStorage.getItem(key);
      } catch (error) {
        return null;
      }
    },
    set: function (key, value) {
      try {
        localStorage.setItem(key, value);
      } catch (error) {
        // Not kept: the choice holds for this page only.
      }
    },
  };
  var all = function (selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  };
  var show = function (element) {
    element.hidden = false;
  };

  // The header. From 1100 px the style sheet sets the links in the header's
  // line; where they would not fit between the name and the tools (a long
  // language), they fold into the menu as on a narrower screen. While the
  // menu is open, everything behind it is inert, so the focus stays in it;
  // Escape closes it and the focus goes back to the menu button.
  (function () {
    var header = document.querySelector('.site-header');
    var bar = header && header.querySelector('.header-bar');
    var menu = document.getElementById('site-menu');
    if (!bar || !menu) return;
    var brand = bar.querySelector(':scope > .brand');
    var tools = bar.querySelector('.header-tools');
    var links = menu.querySelector('.site-nav ul');
    var wide = window.matchMedia('(min-width: 1100px)');
    var fit = function () {
      header.removeAttribute('data-nav-fold');
      if (!wide.matches || !brand || !tools || !links) return;
      var a = brand.getBoundingClientRect();
      var b = tools.getBoundingClientRect();
      var room = Math.max(b.left - a.right, a.left - b.right);
      var gap = parseFloat(getComputedStyle(bar).columnGap) || 0;
      if (links.scrollWidth + 2 * gap > room) header.setAttribute('data-nav-fold', '');
      else if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
    };
    if (window.ResizeObserver) new ResizeObserver(fit).observe(bar);
    else window.addEventListener('resize', fit);
    wide.addEventListener('change', fit);
    fit();
    var behind = [document.querySelector('.skip'), document.querySelector('[data-lang-offer]'), document.getElementById('_main'), document.querySelector('.site-footer'), brand, tools];
    menu.addEventListener('beforetoggle', function (event) {
      var open = event.newState === 'open';
      behind.forEach(function (element) {
        if (element) element.inert = open;
      });
    });
  })();

  // A text folded away opens when the address names it.
  (function () {
    var open = function () {
      var part = document.getElementById(location.hash.slice(1));
      if (part && part.matches('details.fold')) part.open = true;
    };
    window.addEventListener('hashchange', open);
    open();
  })();

  // The light/dark switch. Pressed means dark.
  (function () {
    var buttons = all('[data-theme-toggle]');
    if (!buttons.length) return;
    var media = window.matchMedia('(prefers-color-scheme: dark)');
    var current = function () {
      return root.getAttribute('data-theme') || (media.matches ? 'dark' : 'light');
    };
    var mark = function () {
      buttons.forEach(function (button) {
        button.setAttribute('aria-pressed', String(current() === 'dark'));
      });
    };
    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        var next = current() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        store.set('theme', next);
        mark();
      });
      show(button);
    });
    media.addEventListener('change', mark);
    mark();
  })();

  // The Simple / Technical switch. The choice holds on every page; hoods
  // open in Technical.
  (function () {
    var apply = function (depth) {
      root.setAttribute('data-depth', depth);
      all('details.hood').forEach(function (details) {
        details.open = depth === 'technical';
      });
      all('[data-depth-value]').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.getAttribute('data-depth-value') === depth));
      });
    };
    var stored = store.get('depth');
    if (['simple', 'technical'].indexOf(stored) >= 0) apply(stored);
    all('[data-depth-switch]').forEach(function (group) {
      all('[data-depth-value]', group).forEach(function (button) {
        button.addEventListener('click', function () {
          var depth = button.getAttribute('data-depth-value');
          apply(depth);
          store.set('depth', depth);
        });
      });
      show(group);
    });
  })();

  // The visitor's system: windows, macos, linux, android or ios.
  (function () {
    var marked = all('[data-platform]');
    if (!marked.length) return;
    var agent = navigator.userAgent || '';
    var hint = (navigator.userAgentData && navigator.userAgentData.platform) || '';
    var system = /android/i.test(agent)
      ? 'android'
      : /iphone|ipad|ipod/i.test(agent)
        ? 'ios'
        : /win/i.test(hint || agent)
          ? 'windows'
          : /mac/i.test(hint || agent)
            ? 'macos'
            : /linux|cros|x11/i.test(hint || agent)
              ? 'linux'
              : '';
    if (!system) return;
    root.setAttribute('data-visitor-platform', system);
    marked.forEach(function (element) {
      if ((element.getAttribute('data-platform') || '').split(/\s+/).indexOf(system) < 0) return;
      element.setAttribute('data-yours', '');
      all('[data-yours-label]', element).forEach(show);
    });
    all('[data-platform-order]').forEach(function (list) {
      all(':scope > [data-yours]', list)
        .reverse()
        .forEach(function (child) {
          list.insertBefore(child, list.firstElementChild);
        });
    });
  })();

  // Tabs. Inside [data-tabs]: a list [data-tab-list] of links [data-tab] to
  // the panels [data-tab-panel]. Without this the links lead to the panels.
  // An address that names a panel, or something in one, chooses its tab.
  all('[data-tabs]').forEach(function (scope) {
    var list = scope.querySelector('[data-tab-list]');
    var tabs = all('[data-tab]', scope);
    var panels = tabs.map(function (tab) {
      return document.getElementById((tab.getAttribute('href') || '').slice(1));
    });
    if (!list || !tabs.length || panels.indexOf(null) >= 0) return;
    list.setAttribute('role', 'tablist');
    all(':scope > li', list).forEach(function (item) {
      item.setAttribute('role', 'presentation');
    });
    var select = function (index, focus) {
      tabs.forEach(function (tab, i) {
        var on = i === index;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        panels[i].hidden = !on;
      });
      if (focus) tabs[index].focus();
    };
    var named = function () {
      var id;
      try {
        id = decodeURIComponent(location.hash.slice(1));
      } catch (error) {
        return -1;
      }
      var target = id && document.getElementById(id);
      if (!target) return -1;
      for (var i = 0; i < panels.length; i++) if (panels[i].contains(target)) return i;
      return -1;
    };
    tabs.forEach(function (tab, i) {
      if (!tab.id) tab.id = panels[i].id + '-tab';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panels[i].id);
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', tab.id);
      panels[i].removeAttribute('aria-label');
      panels[i].tabIndex = 0;
      tab.addEventListener('click', function (event) {
        event.preventDefault();
        select(i, false);
      });
      tab.addEventListener('keydown', function (event) {
        var rtl = getComputedStyle(scope).direction === 'rtl';
        var to = -1;
        if (event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) to = (i + 1) % tabs.length;
        else if (event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) to = (i - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') to = 0;
        else if (event.key === 'End') to = tabs.length - 1;
        if (to < 0) return;
        event.preventDefault();
        select(to, true);
      });
    });
    scope.setAttribute('data-tabs-ready', '');
    select(Math.max(named(), 0), false);
    // Tabs that turn by themselves have a button that pauses them
    // ([data-tabs-motion], aria-pressed). While the block is in the middle
    // of the window (data-turning) a line fills under the chosen tab (the
    // style sheet's animation, which also waits for the pointer and the
    // focus); when it is full the next tab is chosen. Who chooses a tab
    // keeps it: the turning is paused.
    var motion = scope.querySelector('[data-tabs-motion]');
    if (motion && window.IntersectionObserver && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var pause = function (on) {
        motion.setAttribute('aria-pressed', String(on));
      };
      motion.hidden = false;
      if (named() >= 0) pause(true);
      motion.addEventListener('click', function () {
        pause(motion.getAttribute('aria-pressed') !== 'true');
      });
      ['click', 'keydown'].forEach(function (kind) {
        list.addEventListener(kind, function (event) {
          if (kind === 'click' || event.key !== 'Tab') pause(true);
        });
      });
      scope.addEventListener('animationend', function (event) {
        var at = tabs.indexOf(event.target);
        if (event.animationName === 'tab-turn' && at >= 0) select((at + 1) % tabs.length, false);
      });
      new IntersectionObserver(
        function (entries) {
          scope.toggleAttribute('data-turning', entries[entries.length - 1].isIntersecting);
        },
        { rootMargin: '-30% 0px' },
      ).observe(scope);
    }
    window.addEventListener('hashchange', function () {
      var i = named();
      if (i >= 0) select(i, false);
    });
  });

  // Copy buttons: data-copy names the element whose text is copied, or is
  // empty for the code of the .code-box the button is in. The label says
  // data-copied for a moment, or data-failed when the browser refuses.
  if (navigator.clipboard && navigator.clipboard.writeText) {
    all('[data-copy]').forEach(function (button) {
      var name = button.getAttribute('data-copy');
      var box = button.closest('.code-box');
      var source = name ? document.getElementById(name) : box && box.querySelector('code');
      if (!source) return;
      var label = button.querySelector('.copy-label') || button;
      var text = label.textContent;
      var timer = 0;
      var say = function (words, done) {
        label.textContent = words || text;
        if (done) button.setAttribute('data-done', '');
        else button.removeAttribute('data-done');
        clearTimeout(timer);
        timer = setTimeout(function () {
          label.textContent = text;
          button.removeAttribute('data-done');
        }, done ? 2000 : 4000);
      };
      button.addEventListener('click', function () {
        navigator.clipboard.writeText(source.textContent.replace(/\n$/, '')).then(
          function () {
            say(button.getAttribute('data-copied'), true);
          },
          function () {
            say(button.getAttribute('data-failed'), false);
          },
        );
      });
      show(button);
    });
  }

  // A picture that moves once when it comes into view: marked data-seen.
  (function () {
    var marked = all('[data-in-view]');
    if (!marked.length || !window.IntersectionObserver) return;
    var watch = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute('data-seen', '');
          watch.unobserve(entry.target);
        });
      },
      { threshold: 0.6 },
    );
    marked.forEach(function (element) {
      watch.observe(element);
    });
  })();

  // A row of cards that turns by itself ([data-rail]). Where it does not
  // fit on one line and motion is welcome, it is marked data-rail-on (one
  // line, clipped) and moves on a card every few seconds, the first card
  // going round to the end. It rests while out of view, while the tab is
  // hidden, while the pointer or the focus is on it, and while its button
  // ([data-rail-motion], aria-pressed) holds it paused.
  (function () {
    var rails = all('[data-rail]');
    if (!rails.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    rails.forEach(function (rail) {
      var row = rail.querySelector('ul');
      var button = rail.querySelector('[data-rail-motion]');
      if (!row) return;
      var paused = false;
      var near = false;
      var seen = false;
      var moving = false;
      var width = -1;
      var measure = function () {
        if (rail.clientWidth === width) return;
        width = rail.clientWidth;
        rail.setAttribute('data-rail-on', '');
        var on = width > 0 && row.scrollWidth > width + 1;
        if (!on) rail.removeAttribute('data-rail-on');
        if (button) button.hidden = !on;
      };
      var step = function () {
        if (paused || near || !seen || moving || document.hidden || !rail.hasAttribute('data-rail-on')) return;
        var first = row.firstElementChild;
        var pitch = first.getBoundingClientRect().width + (parseFloat(getComputedStyle(row).columnGap) || 0);
        var way = getComputedStyle(row).direction === 'rtl' ? 1 : -1;
        moving = true;
        row.style.transition = 'transform 700ms cubic-bezier(.2, .7, .2, 1)';
        row.style.transform = 'translateX(' + way * pitch + 'px)';
        var done = function () {
          if (!moving) return;
          moving = false;
          row.removeEventListener('transitionend', done);
          row.style.transition = 'none';
          row.appendChild(first);
          row.style.transform = '';
        };
        row.addEventListener('transitionend', done);
        window.setTimeout(done, 900);
      };
      rail.addEventListener('mouseenter', function () { near = true; });
      rail.addEventListener('mouseleave', function () { near = false; });
      rail.addEventListener('focusin', function () { near = true; });
      rail.addEventListener('focusout', function () { near = false; });
      if (button) {
        button.addEventListener('click', function () {
          paused = !paused;
          button.setAttribute('aria-pressed', String(paused));
        });
      }
      if (window.IntersectionObserver) {
        new IntersectionObserver(function (entries) {
          seen = entries[entries.length - 1].isIntersecting;
        }).observe(rail);
      } else seen = true;
      if (window.ResizeObserver) new ResizeObserver(measure).observe(rail);
      else window.addEventListener('resize', measure);
      measure();
      window.setInterval(step, 3200);
    });
  })();

  // A drawing whose script waits until it comes within a screen of the
  // window: the element names the script, a file of the site's own, which is
  // added once to the page; the drawing takes it from there. A drawing that
  // is not shown (another view of the page) is never near, so its script is
  // not fetched.
  (function () {
    var waiting = all('[data-load-script]');
    if (!waiting.length || !window.IntersectionObserver) return;
    var watch = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          watch.unobserve(entry.target);
          var script = document.createElement('script');
          script.src = entry.target.getAttribute('data-load-script');
          document.head.appendChild(script);
        });
      },
      { rootMargin: '100% 0px' },
    );
    waiting.forEach(function (element) {
      watch.observe(element);
    });
  })();

  // A film of the first page: nothing of it loads with the page. Its Play
  // button is shown, and the first press marks the film (data-film-wanted)
  // and fetches the player, a file of the site's own, which starts the film
  // and answers every later press itself (film-player.js).
  (function () {
    var asked = false;
    all('[data-film] .film').forEach(function (film) {
      var button = film.querySelector('.film-play');
      if (!button || !window.IntersectionObserver || !document.head.attachShadow) return;
      button.addEventListener('click', function () {
        if (window.HomesmFilm && window.HomesmFilm.player) return;
        all('[data-film-wanted]').forEach(function (other) {
          other.removeAttribute('data-film-wanted');
        });
        film.setAttribute('data-film-wanted', '');
        if (asked) return;
        asked = true;
        var script = document.createElement('script');
        script.src = film.closest('[data-film]').getAttribute('data-player');
        document.head.appendChild(script);
      });
      show(button);
    });
  })();

  // The visitor's own language. Choosing one, in the menu or by the offer, is
  // remembered, and language.js opens the site's pages in it from then on.
  // The offer is a line they can dismiss, shown once on a page that is not in
  // the language language.js found for them (data-lang-wanted). Its words, in
  // that language, are in a script of the site (offers.js, which the build
  // makes and data-lang-offer names), fetched only then. The line floats at
  // the foot of the window, so it moves nothing on the page.
  (function () {
    var links = all('[data-lang-link]');
    var choose = function (link, tag) {
      // auxclick: the middle button opens the page in a new tab.
      ['click', 'auxclick'].forEach(function (kind) {
        link.addEventListener(kind, function (event) {
          if (event.button !== 2) store.set('lang', tag);
        });
      });
    };
    links.forEach(function (link) {
      choose(link, link.getAttribute('hreflang'));
    });
    var holder = document.querySelector('[data-lang-offer]');
    if (!holder || store.get('lang') || store.get('lang-offer') === 'dismissed') return;
    var wanted = root.getAttribute('data-lang-wanted');
    var offer =
      wanted !== root.lang &&
      links.filter(function (link) {
        return link.getAttribute('hreflang') === wanted;
      })[0];
    if (!offer) return;
    var draw = function () {
      var words = window.HomesmOffers[wanted];
      var own = offer.querySelector('[dir]');
      var line = document.createElement('p');
      line.lang = wanted;
      line.dir = (own && own.getAttribute('dir')) || 'ltr';
      line.className = 'lang-offer-line';
      var said = document.createElement('span');
      said.textContent = words[0] + ' ';
      var go = document.createElement('a');
      go.href = offer.href;
      go.textContent = words[1];
      choose(go, wanted);
      var close = document.createElement('button');
      close.type = 'button';
      close.className = 'button quiet small';
      close.textContent = words[2];
      close.addEventListener('click', function () {
        store.set('lang-offer', 'dismissed');
        // The focus was on the button that goes: it moves on to the page.
        var next = document.getElementById('_main');
        holder.hidden = true;
        if (next) next.focus({ preventScroll: true });
      });
      line.appendChild(said);
      line.appendChild(go);
      line.appendChild(document.createTextNode(' '));
      line.appendChild(close);
      holder.appendChild(line);
      show(holder);
    };
    var script = document.createElement('script');
    script.src = holder.getAttribute('data-lang-offer');
    script.onload = draw;
    document.head.appendChild(script);
  })();
})();
