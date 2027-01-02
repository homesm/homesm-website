// The demo page's launch area once the demo is open: this week's password.
//
//   [data-demo-door]     the launch area (#open); names the address of the
//                        demo's door, and in data-demo-work the script of
//                        the work the door asks for (demo-work.js)
//   [data-demo-ask]      its first part, with the button [data-demo-open],
//                        hidden until this shows it
//   [data-demo-step]     its second: [data-demo-title] says "One moment,
//                        please", then "This week's password", [data-demo-meter]
//                        how far the work is, [data-demo-password] holds the
//                        password and [data-demo-go] is the link to the demo
//   [data-demo-failed]   its third: [data-demo-why] says why there is none,
//                        and [data-demo-again] asks again, after the seconds
//                        it counts down when the door says to wait
//
// The site holds no password. Only after the visitor's press, or when the
// address names the launch area (#open: every button of the site that leads
// to the demo, and the demo's own page), this asks the demo's door for a
// challenge, has a worker solve it and hands it in for the password. These
// two questions to the demo are the only ones a script of the site sends.
// The password stands in the page and nowhere else: not in the address, the
// browser's storage or its log. A demo without a password is
// opened at once.
(function () {
  'use strict';
  var area = document.querySelector('[data-demo-door]');
  // Hidden: language.js is leaving this page for the visitor's language.
  if (!area || document.documentElement.hidden) return;
  var part = function (name) {
    return area.querySelector('[data-demo-' + name + ']');
  };
  var door = area.getAttribute('data-demo-door');
  var ask = part('ask');
  var step = part('step');
  var failed = part('failed');
  var title = part('title');
  var meter = part('meter');
  var password = part('password');
  var why = part('why');
  var again = part('again');
  var go = part('go');
  var DAY = 24 * 60 * 60 * 1000;
  var busy = false;
  var came = 0;

  var show = function (which) {
    [ask, step, failed].forEach(function (one) {
      one.hidden = one !== which;
    });
  };

  // An answer of the door: what it says, or its refusal ({ code }).
  var read = function (response) {
    return response.json().then(function (body) {
      if (response.ok) return body;
      throw body.error || {};
    });
  };
  // No answer within 20 seconds is none.
  var limit = function () {
    var stop = new AbortController();
    setTimeout(function () {
      stop.abort();
    }, 20000);
    return stop.signal;
  };

  var solved = function (given) {
    return new Promise(function (resolve, reject) {
      var worker = new Worker(area.getAttribute('data-demo-work'));
      worker.onerror = reject;
      worker.onmessage = function (event) {
        if (typeof event.data === 'number') {
          meter.value = event.data / given.numbers;
          return;
        }
        worker.terminate();
        resolve(event.data);
      };
      worker.postMessage([given.challenge, given.zero_bits, given.numbers]);
    });
  };

  // This week's password; nothing when the demo opens without one. A
  // challenge that is not good any more is asked for again.
  var get = function (tries) {
    return fetch(door, { cache: 'no-store', credentials: 'omit', signal: limit() })
      .then(read)
      .then(function (given) {
        if (!given.password) return '';
        return solved(given).then(function (numbers) {
          return fetch(door + '/password', {
            method: 'POST',
            cache: 'no-store',
            credentials: 'omit',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ challenge: given.challenge, numbers: numbers }),
            signal: limit(),
          })
            .then(read)
            .then(function (answer) {
              return answer.password;
            });
        });
      })
      .catch(function (wrong) {
        if (wrong.code === 'no_password') return '';
        if (wrong.code === 'demo_door' && tries > 1) return get(tries - 1);
        throw wrong;
      });
  };

  // Too many questions: the door says how many seconds to wait, and the
  // button counts them down.
  var label = again.textContent;
  var wait = function (seconds) {
    again.textContent = seconds > 0 ? label + ' (' + seconds + ')' : label;
    if (seconds > 0) again.setAttribute('aria-disabled', 'true');
    else again.removeAttribute('aria-disabled');
    if (seconds > 0) setTimeout(wait, 1000, seconds - 1);
  };

  var start = function () {
    if (busy) return;
    busy = true;
    // Who pressed a button has the focus here: it stays in the area, whose
    // parts take turns, and Tab goes on to Copy and to the demo.
    var held = area.contains(document.activeElement);
    password.textContent = '';
    meter.value = 0;
    step.setAttribute('data-demo-working', '');
    show(step);
    title.textContent = title.getAttribute('data-demo-wait');
    if (held) {
      step.focus({ preventScroll: true });
      area.scrollIntoView({ block: 'nearest' });
    }
    get(3).then(
      function (word) {
        busy = false;
        if (!word) {
          // Straight to the demo. Opened by #open, this page is not left in
          // the history, where Back would lead to the demo again.
          if (location.hash === '#open') location.replace(go.href);
          else location.assign(go.href);
          return;
        }
        came = Date.now();
        title.textContent = title.getAttribute('data-demo-ready');
        password.textContent = word;
        step.removeAttribute('data-demo-working');
      },
      function (wrong) {
        busy = false;
        held = area.contains(document.activeElement);
        show(failed);
        var many = wrong && wrong.code === 'too_many_attempts';
        why.textContent = why.getAttribute(many ? 'data-demo-busy' : 'data-demo-silent');
        wait(many ? Math.ceil(wrong.retry_after_s) || 0 : 0);
        if (held) again.focus({ preventScroll: true });
      },
    );
  };

  // The password is this week's, and good for a day after it: a page that
  // has stood open longer than a day asks anew. So does one come back to
  // after it led to a demo without a password.
  var forget = function () {
    if (busy || step.hidden || (password.textContent && Date.now() - came < DAY)) return;
    password.textContent = '';
    show(ask);
  };
  window.addEventListener('pageshow', forget);
  document.addEventListener('visibilitychange', forget);

  var named = function () {
    if (location.hash === '#open' && !ask.hidden) start();
  };
  part('open').addEventListener('click', start);
  again.addEventListener('click', function () {
    if (!again.hasAttribute('aria-disabled')) start();
  });
  part('open').hidden = false;
  window.addEventListener('hashchange', named);
  // A page the browser prepares before it is opened asks for nothing yet.
  if (document.prerendering) document.addEventListener('prerenderingchange', named, { once: true });
  else named();
})();
