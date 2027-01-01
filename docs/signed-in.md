# The page `/signed-in/`

`https://home-sm.com/signed-in/` is where a sign-in with a device maker
ends when HomeSM started it. The page shows the code the maker sent, and the
person pastes that code into HomeSM.

## Why the site has it

Some modules of HomeSM sign a person in to a device maker's cloud on the
maker's own page, by OAuth 2.0 with the authorization code and PKCE: the
modules for Spotify, SmartThings and cars do. After the sign-in the maker
sends the browser to one address, the redirect address that was registered
with the maker beforehand. A home has no address a maker could be given, so
the address that is registered is this page.

The home that began the sign-in needs the code the maker sends, and only that
home can use it: it trades the code for tokens together with a verifier that
never leaves it. The page does not know which home that is and reaches none.
The person carries the code: the set-up step in HomeSM that linked to the
maker's page has one field, which takes the code or this page's whole
address.

## What the page receives

The maker adds its answer to the address:

| In the address | When |
|---|---|
| `code` and `state` | the person allowed access |
| `error`, sometimes with `error_description`, and `state` | the person did not, or the maker refused |

Makers put the answer in the query. The page reads the fragment as well, as
HomeSM does.

## What the page does

| The address holds | The page |
|---|---|
| a `code` | shows the code and says to copy it, go back to HomeSM and paste it into the set-up step. A button copies it; where the browser cannot copy, the code is selected instead, or there is no button |
| a `code` that HomeSM would not read as a code when it is pasted alone: one with a space, `?`, `#`, `code=` or `error=` in it, with a character outside printable ASCII, or longer than 2048 characters | says to copy the page's whole address and offers a button that copies it |
| `error=access_denied` | says that the sign-in was not finished because access was not allowed, and to start again from the set-up step |
| any other `error` | says that the sign-in was not finished and to start again from the set-up step |
| neither | says that there is nothing to copy and that a sign-in starts from the set-up step in HomeSM |

With a refusal the page also shows the `error` itself, when it has the form
of an error code: at most 40 characters, each a lower-case letter, a digit,
`_`, `.` or `-`, as in `access_denied` and `server_error`. An `error` of any
other form is not shown, and `error_description` is never shown.

The address is read the way HomeSM reads a pasted address (`read_answer` in
`crates/homesm-oauth/src/oauth.rs` of HomeSM): the query, then the fragment;
the first value of a name; `error` before `code`. A change to that function
is followed here, in `site/scripts/signed-in.js` and in the cases of
`tools/check/signed-in.mjs`.

The field of a set-up step takes at most 2048 characters. HomeSM reads the
page's whole address right when the address is no longer than that. A code
of more than 2048 characters cannot be pasted alone, and the address that
holds it is longer still, so a sign-in that ends with such a code cannot be
finished. The limit is HomeSM's: it is the length the step's field takes.

When HomeSM is given the whole address, it also checks that `state` belongs
to the sign-in it began. The page checks no `state`: it has nothing to
compare it with.

Without its script the page says to copy its whole address from the
browser's address bar, which is right whatever the address holds.

## What the page keeps to

- **The page sends nothing and keeps nothing.** The script makes no request,
  never sends the browser to another address, sets no cookie and stores
  nothing, and the site's Content-Security-Policy allows a script no
  connection at all. From the page the code goes nowhere until the person
  pastes it.
- **The request for the page carries the code to the site's host.** The
  maker puts the code in the query of the address, so the browser sends it
  to the host when it asks for the page, as it does with every redirect
  address of OAuth. This does no harm: a code is used once, it lasts a short
  time, and it is worth nothing without the verifier that never leaves the
  home. It is a credential all the same, so the host keeps the query out of
  its logs ([deploy.md](deploy.md)).
- **Every value from the address is a stranger's text.** Anyone can make a
  link to the page with an address of their own making, and the page is
  outside the preview gate. The script puts a value on the page as text
  only, never as markup. It shows no sentence from the address at all: an
  `error` is shown only in the form of an error code, and
  `error_description`, which anyone could have written, is left out, so
  that the page never passes a stranger's message on as what the maker
  said. HomeSM's own step shows the error code and no description either.
- **The code is for the person's own home.** A code lets the home that began
  the sign-in into the person's account with the maker. A person who
  followed a sign-in link that someone else sent them ends on this page
  too, holding a code for that other home. Beside the code, and beside the
  address, the page says to paste it only into the person's own HomeSM,
  whoever asks for it.
- **The address is told to no other host.** `Referrer-Policy: no-referrer` in
  `headers.json` keeps the page's address, which holds the code, out of every
  request the browser makes from it.
- **One script file, no script text.** The script is `site/scripts/signed-in.js`,
  served from the site itself under a name that carries its hash. The policy
  allows `script-src 'self'` and nothing more. The page loads this one script
  and no other: not `theme.js` and `site.js`, which the pages behind the
  preview gate load.
- **It works for a person the preview gate would stop.** The page is outside
  the gate (`edge.json`), and so is everything it loads: its style sheet, its
  icon and its script are served under `/signed-in/assets/`.

## The address is fixed

A maker sends the browser only to the exact address registered with it:
`https://home-sm.com/signed-in/`, with the slash at its end. The page
keeps this address. Moving it means changing the registration with every
maker and the address the modules of HomeSM are built with
(`HOMESM_<MODULE>_REDIRECT_URI`).

## How it is checked

`sh tools/check.sh` proves that the page exists, carries the robots tag,
loads nothing from another host and nothing from behind the preview gate, and
that its one script is a file with no script text in the page.

It then runs the script for addresses of every kind in the table above,
against a stand-in for the browser: the address, the document, the page's
elements, the clipboard, the selection and the global names. The stand-in
lets the script read the address, find an element, show or hide it, set its
text, read its `data-` values, take a click, copy inside that click, and
select the code. Every other read and every other write is a problem. A
script that sends the browser to another address, or looks for a way to
send, therefore fails the check for what it does, however it is written.

The check proves this of itself too: it runs scripts that do such things and
fails unless each one is caught.
