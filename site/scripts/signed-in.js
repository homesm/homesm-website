// The script of the page /signed-in/. No other page of the site runs one.
//
// A device maker's cloud sends the browser to this page when a sign-in that a
// set-up step in HomeSM began has ended there. The answer is in the page's
// address: `code` and `state`, or `error`. The home that began the sign-in
// needs the code, and the person carries it there: they paste the code, or
// this page's whole address, into that step. So the page shows the code and
// copies it when asked. It sends nothing anywhere and keeps nothing.
//
// The address is read the way HomeSM reads it when the whole address is
// pasted (read_answer in crates/homesm-oauth/src/oauth.rs of HomeSM): the
// query, then the fragment; the first value of a name; `error` before `code`.
//
// Whatever the address holds comes from a stranger. It is put on the page as
// text only, never as markup. Of a refusal the page shows the error when it
// has the form of an error code, and nothing else: `error_description` is a
// sentence anyone could have written, and it is never shown.
//
// Without this script the page still says what to do: copy its whole address.

(() => {
  'use strict';

  // The longest answer a set-up step of HomeSM takes.
  const CODE_MAX = 2048;
  // The form of an error code, such as access_denied: the names OAuth and the
  // makers use are lower-case words joined by "_", and none is this long.
  const ERROR_CODE = /^[a-z0-9_.-]{1,40}$/;

  const el = (id) => document.getElementById(id);
  const reveal = (id) => {
    const node = el(id);
    if (node) node.hidden = false;
    return node;
  };
  // Shows one of the page's blocks in place of the first one.
  const swapTo = (id) => {
    const first = el('si-address');
    if (reveal(id) && first) first.hidden = true;
  };

  // A code that HomeSM reads as a code when it is pasted alone: printable
  // characters with no space, no "?" or "#", no "code=" or "error=" inside,
  // and no longer than a step takes. Any other code would be read as an
  // address or refused, so the page offers its whole address instead, which
  // HomeSM reads right when the address is no longer than a step takes.
  const pastesAlone = (code) => /^[\x21-\x7e]+$/.test(code) && code.length <= CODE_MAX && !/[?#]|code=|error=/.test(code);

  // Offers the button of a block, where this browser can copy. The button
  // hands `text` to the browser inside the click itself, because a browser may
  // refuse a copy that is made later; when the copy fails, `select` is
  // selected for copying by hand.
  const offerCopy = (block, text, select) => {
    const button = el(`${block}-copy`);
    const status = el(`${block}-status`);
    if (!button || !status || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') return;
    const copied = () => {
      status.textContent = status.dataset.copied;
    };
    const failed = () => {
      const selection = select && window.getSelection();
      if (selection) selection.selectAllChildren(select);
      status.textContent = status.dataset.failed;
    };
    button.addEventListener('click', () => {
      let written;
      try {
        written = navigator.clipboard.writeText(text);
      } catch {
        failed();
        return;
      }
      Promise.resolve(written).then(copied, failed);
    });
    reveal(`${block}-actions`);
  };

  const answer = new URLSearchParams(`${location.search.slice(1)}&${location.hash.slice(1)}`);
  const error = answer.get('error');
  const code = answer.get('code');

  if (error !== null) {
    reveal(error === 'access_denied' ? 'si-denied' : 'si-refused');
    const errorNode = el('si-said-error');
    if (errorNode && ERROR_CODE.test(error)) {
      errorNode.textContent = error;
      reveal('si-said');
    }
    swapTo('si-error');
  } else if (code && pastesAlone(code)) {
    const codeNode = el('si-code-text');
    if (codeNode) {
      codeNode.textContent = code;
      offerCopy('si-code', code, codeNode);
      swapTo('si-code');
    }
  } else if (code) {
    offerCopy('si-address', location.href, null);
  } else {
    swapTo('si-empty');
  }
})();
