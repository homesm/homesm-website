// The films of the first page: site.js fetches this file when a visitor
// first presses a film's Play button, and it takes over from there. Nothing
// of a film loads before that press.
//
// A film is a script and a style sheet of the site's own, exported from the
// films' source (export-web.mjs in homesm-social, docs/design.md "The
// films"): the script adds one function to window.HomesmFilm, which makes the
// film in a root it is given. Here the root is the shadow root of an element
// put into the film's box, so neither the site's styles nor the film's
// reach the other; the film's sheet is a <link> inside it.
//
//   [data-film]          the films' block: data-pause, data-replay and
//                        data-time, the words of the time bar (Play is the
//                        Play button's own)
//   .film                a film: data-name (family or tech), data-js its
//                        script, data-words the script of its words in the
//                        page's language, data-lang that language's tag,
//                        data-css its style sheet, data-pics the
//                        addresses of its pictures (a picture's name is its
//                        file's name before the hash); its still, and the
//                        still's <source media> says where it is upright
//
// The film carries the page's language and direction: its words are the
// page's language's (a script of its own, fetched before the film's), and
// right to left its layout of words is mirrored (the film does that).
//
// One film plays at a time: pressing Play on the other, or switching the
// Simple / Technical view, stops the one that plays and removes it, with
// every listener, observer and animation frame it had. A film never starts
// by itself: it pauses when it leaves the screen or the tab is hidden, and
// waits for Play. It has the shape of its still: upright where the window
// is narrower than 48rem (the site's border for wide frames, where the
// section is about 720 px wide), wide from there; it is made again in the
// other shape when the window crosses the border.
(function () {
  'use strict';
  var films = window.HomesmFilm || (window.HomesmFilm = {});
  if (films.player) return;
  var root = document.documentElement;
  var current = null;
  var wanted = null;
  var scripts = {};

  // A script of the site's own, added once; then `done`.
  var load = function (src, done) {
    var entry = scripts[src];
    if (entry === true) return done();
    if (entry) return entry.push(done);
    scripts[src] = [done];
    var script = document.createElement('script');
    script.src = src;
    script.addEventListener('load', function () {
      var waiting = scripts[src];
      scripts[src] = true;
      waiting.forEach(function (fn) {
        fn();
      });
    });
    document.head.appendChild(script);
  };
  var labelsOf = function (block) {
    var words = block.closest('[data-film]');
    return {
      play: block.querySelector('.film-play').textContent.trim(),
      pause: words.getAttribute('data-pause'),
      replay: words.getAttribute('data-replay'),
      time: words.getAttribute('data-time'),
    };
  };
  // The address of a picture by its name: /assets/film/shots/home2-dark-2880.0123456789.webp is home2-dark-2880.
  var picturesOf = function (block) {
    var map = {};
    (block.getAttribute('data-pics') || '').split(/\s+/).forEach(function (address) {
      if (address) map[address.replace(/^.*\//, '').replace(/\.[0-9a-f]{10}\.webp$/, '')] = address;
    });
    return function (name) {
      return map[name] || '';
    };
  };
  var upright = function (block) {
    return window.matchMedia(block.querySelector('source[media]').media);
  };

  // Stops the film that plays and removes it; the still comes back.
  var stop = function () {
    wanted = null;
    if (!current) return;
    var gone = current;
    current = null;
    if (gone.film) gone.film.destroy();
    gone.seen.disconnect();
    gone.shape.removeEventListener('change', gone.reshape);
    gone.host.remove();
    gone.block.removeAttribute('data-on');
  };

  // Makes the film of a block in its box, at the time `at`, and plays it
  // when `play` is true. The film is built once its sheet has loaded, as its
  // scenes measure what they draw.
  var mount = function (block, at, play, focus) {
    stop();
    wanted = block;
    var name = block.getAttribute('data-name');
    var lang = block.getAttribute('data-lang') || 'en';
    // its words in the page's language first, then the film itself
    var both = function (done) {
      load(block.getAttribute('data-words'), function () {
        load(block.getAttribute('data-js'), done);
      });
    };
    both(function () {
      var words = window.HomesmFilmWords && window.HomesmFilmWords[name + '/' + lang];
      if (wanted !== block || typeof films[name] !== 'function' || !words) return;
      var host = document.createElement('div');
      host.className = 'film-host';
      host.lang = root.getAttribute('lang') || lang;
      host.dir = root.getAttribute('dir') || 'ltr';
      var shadow = host.attachShadow({ mode: 'open' });
      var sheet = document.createElement('link');
      sheet.rel = 'stylesheet';
      sheet.href = block.getAttribute('data-css');
      shadow.appendChild(sheet);
      var shape = upright(block);
      var tall = shape.matches;
      var entry = { block: block, host: host, film: null, tall: tall, shape: shape };
      entry.seen = new IntersectionObserver(function (entries) {
        if (!entries[entries.length - 1].isIntersecting && entry.film) entry.film.pause();
      });
      entry.reshape = function () {
        if (current === entry && entry.film && shape.matches !== tall) mount(block, entry.film.time(), entry.film.playing(), false);
      };
      shape.addEventListener('change', entry.reshape);
      current = entry;
      block.setAttribute('data-on', '');
      block.appendChild(host);
      sheet.addEventListener('load', function () {
        if (current !== entry) return;
        var make = films[name](shadow, {
          size: tall ? '720x1280' : '1280x720',
          pause: true,
          t: at,
          loop: false,
          labels: labelsOf(block),
          picture: picturesOf(block),
          words: words,
        });
        entry.film = make.start();
        entry.seen.observe(host);
        if (play) entry.film.play();
        if (focus) entry.film.focus();
      });
    });
  };

  // Play on a block: its film, from the start.
  var press = function (block) {
    if (current && current.block === block) return;
    mount(block, 0, true, true);
  };
  Array.prototype.slice.call(document.querySelectorAll('[data-film] .film')).forEach(function (block) {
    var button = block.querySelector('.film-play');
    if (button) button.addEventListener('click', function () {
      press(block);
    });
  });
  // The view changes: the film that plays goes.
  new MutationObserver(stop).observe(root, { attributes: true, attributeFilter: ['data-depth'] });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && current && current.film) current.film.pause();
  });
  // What the check in a browser reads: which film plays, and where.
  films.player = {
    state: function () {
      return current && current.film ? { name: current.block.getAttribute('data-name'), time: current.film.time(), playing: current.film.playing(), tall: current.tall } : null;
    },
    stop: stop,
  };
  // The press that fetched this file.
  var first = document.querySelector('[data-film-wanted]');
  if (first) {
    first.removeAttribute('data-film-wanted');
    press(first);
  }
})();
