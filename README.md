# homesm-website

The static site of HomeSM, at `https://home-sm.com` (and `www.home-sm.com`):
what HomeSM is and does, where it runs, the marketplace, the live demo, how
to install it, its documents, what HomeSM Remote Link is with its privacy and terms,
the release notes, and the page `/signed-in/` that a sign-in with a device
maker ends on.

HomeSM is the program people install at home, free and unlimited there.
HomeSM Remote Link is the paid service that makes a home reachable from
anywhere: remote access, the account pages and the gateway for AI
assistants. The site says HomeSM where it speaks of the program, and HomeSM
Remote Link, or Remote Link after its first mention on a page, where it
speaks of the paid service.

The site is HTML and style sheets (one every page loads, and a small one of
its own for a page that needs it), made by the repository's own Node
script. No page loads anything from another host or sets a cookie (the one
question a script asks elsewhere is the demo's, after the visitor's press),
and every page is complete without JavaScript: small scripts of the site's own
add comfort (the light/dark switch, the Simple / Technical switch, tabs, copy
buttons on every page; the row of links on Features and the demo's password on the one
page that needs each), and `/signed-in/` runs its own one. Under the first
page's hero, a section shows two short animated films, the family film in
Simple and the film for technical people in Technical, as a still and a
Play button: the films are code, made in the `homesm-social` repository
and brought in here with its `export-web.mjs` ([docs/design.md](docs/design.md),
"The films"), and nothing of them loads until Play is pressed.

## Build and check

It needs Node.js 24. It renders the `docs` folder of the `homesm`
repository, which the environment variable `HOMESM_DOCS` names
(`../homesm/docs` unless given). Without it, while that repository is
private, the build renders the public stand-in `tests/fixture/docs` and says
so in one line: a few test pages and a `running.md` with every command the
pages take from HomeSM's, so anyone can build and check the site; the links
from the pages to HomeSM's other documents then lead nowhere, and the check
says how many it did not follow.

```bash
npm ci --ignore-scripts
```

installs the one package; `.npmrc` keeps every package's install scripts
from running, also when the flag is left out.

```bash
node tools/build.mjs
```

writes the site into `dist/`. It reads the marketplace catalogue and the
release index from GitHub, and when one cannot be read it uses the
copy in `site/data/` and says so in one line. Its settings:

| Setting | Flag | What it does |
|---|---|---|
| `HOMESM_DOCS` | | the documents to render; unset, `../homesm/docs`, else the stand-in `tests/fixture/docs` |
| `HOMESM_SOURCE_URL` | | the main repository's web address; a link from a document to a file that is not on the site leads there |
| `HOMESM_CATALOGUE` | | the marketplace catalogue, as an address or a file |
| `HOMESM_RELEASE` | | the release index, as an address or a file |
| `HOMESM_WEBSITE_OFFLINE=1` | `--offline` | reads neither; uses the copies |
| `HOMESM_WEBSITE_PSEUDO=1` | `--pseudo` | also builds the pseudo-languages `en-XA` and `ar-XB` ([docs/languages.md](docs/languages.md)) |
| `HOMESM_WEBSITE_DRAFTS=1` | `--drafts` | also builds the draft languages, linked from nowhere |
| `HOMESM_WEBSITE_DEMO` | | another demo than `site.json`'s, open: `https://<host>`, or `http://127.0.0.1:<port>` for one on this computer. The build leads to it, and the preview server's response policy names it in place of the public one |

```bash
node tools/serve.mjs
```

serves `dist/` at `http://127.0.0.1:19310/` with the same response headers
the real host sends. Another port goes after the command.
`http://127.0.0.1:19310/signed-in/?code=abc&state=xyz` shows the page as a
device maker's cloud opens it.

```bash
npm run dev
```

builds the site with the pseudo-languages and serves it.

```bash
sh tools/check.sh
```

first looks for the project's old names and the wrong forms of its names in
every file git lists (but `*.pem`), then installs the pinned packages
(`npm ci --ignore-scripts`), builds the site and runs `tools/check.mjs`, then
`tools/check-browser.mjs` where Playwright is installed in `tools/shots`
(below). Without Node.js 24 on the machine it runs the same steps, but the
browser's, in Docker. The check builds the site more times in temporary
folders: with the pseudo-languages, with `index` open, with every language
of `locales.json` live, in three more states of `site.json`'s switches (a
release public, the demo open, the source public) and with every
integration shown; it answers the build from a host of its own and starts
the preview server, each on a free port from 19310 to 19319;
`HOMESM_WEBSITE_PORTS=<first>-<last>` gives it other ports.

`tools/check.mjs` is the list of the check's steps, in their order; each
step and its rules are in `tools/check/`, a file per subject (`build`,
`pages`, `diagrams`, `search`, `languages`, `files`, `truth`, `css`,
`scripts`, `weight`, `used`, `headers`, `signed-in`, `server`, and
`common.mjs`, what they share).

The checks in a browser need Playwright, which the screenshot tools install:

```bash
cd tools/shots && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci --no-audit --no-fund
```

(leave the variable out where Chromium 1254 is not in Playwright's folder
yet; [tools/shots/README.md](tools/shots/README.md)). `node
tools/check-browser.mjs` builds the site with the pseudo-languages into a
temporary folder and opens its pages in Chromium, answering the browser from
the folder with the headers of `headers.json`, on no port. Without
Playwright, `check.sh` says in one line that it left them out. The workflow
of pull requests does not install it.

### What the check proves

Each rule is first run on test pages made to break it, and the check fails
when a rule does not catch them.

| Subject | What it proves |
|---|---|
| The build | On the documents, pages and assets of `tests/fixture/`: links between documents and to their headings, left-out pages, hashed pictures, the commands read from `running.md` by a page kept as HTML and by a page module (`ctx.running`), the release notes and every way the build refuses them (a diagram among them), a document's Mermaid block drawn as a diagram named by the heading above it (and one the site cannot draw refused with the document and the line), the scripts of a page behind the preview gate and of a page outside it, the shared style sheet and a page's own sheet only on the page whose body class names it; the build refuses a page's sheet that no page loads, a file in `css/` that is neither a part nor a page's sheet, and a sheet that loads another file. The template tag escapes every value, and a value after `href="` or `src="` is an address a page may use (`/…`, `#…`, `https://…` or `mailto:…`), or the build fails with the page and the value; the site's pages refuse a screenshot that is not in `shots.json` and one without its `width` and `height`. The texts refuse a missing key, a blank not filled and a link not given, and `t.list` reads a list the same way; each platform's steps read as the Download page reads them, accented in `en-XA`; a step's address is code, with its slash or not. An error of the build's own is one line; any other is printed with the places of its stack |
| The network | A catalogue item of a kind the site has no name for, or with a value of the wrong type or too long, and a release file whose address is not under `https://github.com/homesm/homesm/releases/download/` are left out with a warning and never stop the build; a release whose version is no version is not used; a host that redirects, or answers more than 4 MB, is not read, and the build takes the copy |
| Pages | A doctype, `lang`, a viewport, a title, one `header`, `main`, `footer` and `h1`, unique ids, named navigation, `alt` on every picture; the shared style sheet first, from the page's own assets folder, then the sheet of each `page-<name>` its body class holds that has one, and no other; no `style` element or attribute, no `on…` attribute, no `meta http-equiv`; no `form`, `object`, `embed`, `iframe`, `base`, `audio`, `video` or `frame`; `link rel` only `stylesheet`, `icon`, `canonical` or `alternate`; the canonical address of each page. Every picture's `srcset` names its files by width (`1440w`) and has `sizes`; at most one picture has `fetchpriority="high"`, inside the hero; `[data-spy]` only on a page that loads `spy.js` |
| Scripts | No script text in a page. A page loads only the site's script files under `/assets/`: `theme.js` in the head, `language.js` there too, after the `hreflang` links and before the style sheets, on exactly the pages that have such links, every other one deferred. `/signed-in/` loads its own one file and nothing else, and run against a stand-in for the browser it shows the code, copies it when asked and sends nothing. No file of `site/scripts/` nor film of `site/assets/film/` holds `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`, `eval(`, `new Function`, `document.cookie` or `import(`; the exceptions are the two questions of `demo.js` to the demo's door, word for word, without credentials and with nothing kept, and, with `marketplace.liveRefresh` on, a fetch of the catalogue's address; no file holds, no string or strings joined with `+` that name `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource` (`self['fe' + 'tch']`), and no text given to `setTimeout` or `setInterval`; every `data-*` attribute a script reads is known as a text it shows or as one that is not (`TEXT_DATA`, `DATA_NOT_TEXT` in `tools/check/common.mjs`) |
| The demo | The site built with the demo open and not open, in every language: the buttons lead to `/demo/#open` or to the tour, only the demo page asks the demo, at the address of its door, the link to the demo itself stands only beside the password, the password's element is empty, `translate="no"`, `data-nosnippet` and left to right, a sentence says that the demo needs JavaScript, and no page names a demo that is not open. The work of `demo-work.js` gives the numbers the core's own test has for its challenge, and is the same text as in the core's `door/page.js` where that repository is beside the documents |
| Diagrams | The reader and the layout of the documents' diagrams on a small flowchart top to bottom and one start to end, a state diagram and a sequence diagram, each read and drawn as written, and on every line they must refuse (another kind, classes, a link they do not draw, a group inside a group, activations, HTML or an entity in a label …) with its line. On the built site: every Mermaid block of a document is a drawing (an SVG with `role="img"`, a name and a `viewBox`), at most 600 units wide and in nothing that scrolls, with its text in "The diagram as text", left to right, and none is left as code; every flowchart and state diagram is laid out with no box over another, no label over a box, every line in straight pieces across and along, starting and ending on the sides of its boxes and running through no other box, and every box in its group's frame and in no other |
| Links | Every link inside the site starts from the root, holds no `?`, and leads to a page and to a heading where it names one; with the stand-in documents, a link to a page of HomeSM's documents the stand-in does not have is counted and not followed. A link to another host is to the demo, or on the list of `site/data/links.json`; links inside the documents are as the documents have them |
| Files | Beside the pages only `robots.txt`, and `sitemap.xml` and `llms.txt` when `index` is open; every other file is under `/assets/` or `/signed-in/assets/`, named with the hash of its content, of a type the upload knows. No style sheet, the shared one or a page's, has an `@import`, and `url()` only of a hashed file under `/assets/` that is not a picture, and no `image-set()` |
| Languages | Every localized page exists in every live language, with that language's `lang` and `dir`; its `hreflang` links name every live language and `x-default`, and each names it back. A page writes the list of languages once: each live language's link once in its body, in the alphabetical order of the languages' names in English, none while one language is live. In the pseudo-language `en-XA` no visible text of a localized page, header and footer included, holds three plain letters `a` to `z` in a row outside `translate="no"`, `code`, `kbd`, `samp` and `pre`, and neither do the title, the description, the Open Graph texts and the `data-*` texts a script shows, but for the names of the glossary of `site/i18n/context.json` and a script's blanks: every sentence comes from `site/i18n/` |
| Texts | Every language of `locales.json` has its texts in `site/i18n` and every line of English (a missing one fails, whatever the status; `npm run check:texts` runs only this); each is in line with the English as it is now: a text edited in English since it was translated fails until it is translated again and stamped (`site/i18n/<tag>.lock.json`, `node tools/i18n-sync.mjs`); in each text the same blanks and the same names of marked links; every plural form of its `Intl.PluralRules` categories; every folder is a language of `locales.json`; lists as long as English's, item by item the same; no key or plural form that English and the language do not have. `context.json` notes only texts of English, and its glossary is a list of names |
| Used | Every icon of `site/components/icon.mjs` is drawn and every text of `common.json` is read, in the check's builds and the states above |
| Style sheets | No physical property or value (`margin-left`, `padding-right`, `left:`, `text-align: left`, `float: right`, `clear: left` and the like); no shorthand of four sides whose end and start differ (`margin: 0 2rem 0 0`, `inset: 0 auto 0 0`) and no `border-radius` unlike on a side; no move along the line (`translateX()`, `translate: 2px 0`) but where a `:dir(rtl)` rule of the same sheet mirrors it; nothing moves for ever but the wall panel's clock; in every part and page's sheet of `site/assets/css/` |
| Contrast | From the tokens of `tokens.css`: 4.5 to 1 for every text token on `--bg`, `--surface`, `--surface-2` and `--sunken`, light and dark, and for `--accent-ink` on `--accent`; 3 to 1 for `--line-strong` on `--bg` |
| Weight | For every page of the site's own (not the documents under `/docs/`, not the release notes under `/releases/`), measured as the host sends it, compressed with gzip: its HTML at most 36 kB (43 kB in a language other than English, whose sentences are longer), the style sheets it loads at most 20 kB together, the scripts it loads at most 8 kB together; each picture it loads at once at most 150 kB as a file (1 kB is 1000 bytes), a picture of an SVG `<image>`, a poster or any element but a lazy `<img>` and its `<picture>` counted as loaded at once. A film block (`data-film`, the first page's films) is counted apart from the page: its own HTML at most 3 kB, and what a Play fetches, each film's script with the films' player at most 52 kB (the family film) or 23 kB (the technical one), the script of its words in the page's language at most 4.5 kB (the family film) or 9.5 kB (the technical one), its sheet at most 10 kB, each of its pictures at most 180 kB as a file, and each still at most 150 kB. The check prints each page's HTML, sheets and scripts, as they are and compressed. With every language of `locales.json` live, in a build aside, the first page still keeps to its weight and writes the list of languages once |
| Truth | While `release.published` is false no page links to a file of a release; the marketplace page never says "verified" or "signed"; Remote Link costs EUR 2.99 a month or EUR 24.99 a year, in euros, wherever a page names its price |
| Money | No sum of money (a currency sign, word or code next to a number: `$5`, `5 $`, `USD 5`, `2,99 €`, `SEK 20'000`, `2,99 zł`, `100 Kč`, `29 kr`, `20 Ft`, `10 lei`, `3 000 円`, `5 euros`; the codes of the currencies where the languages are spoken and their signs as `Intl` writes them, in any language's digits) in what a visitor reads on the site's own pages, outside code: the text, `alt`, `title`, `aria-label` and `placeholder`, the title, the description, the Open Graph texts and the texts a script shows. `/remote-link/` states the price; the documents under `/docs/` and the release notes are left as they are written |
| Names | No old name and no wrong form of a name in any file git lists (`check.sh`); only hosts the service has, no e-mail address, the homes' domain only after a home's name |
| Search engines | With `index` closed: every page and `X-Robots-Tag` say `noindex, nofollow, noarchive, nosnippet, noimageindex`, `robots.txt` forbids everything, there is no sitemap, no `llms.txt` and no structured data. With `index` open, built aside: every page says `index, follow` but `/404.html` and `/signed-in/`, `robots.txt` allows every crawler, AI bots too, and `sitemap.xml` lists exactly the indexable pages of every live language with their `hreflang` links; `llms.txt` names every English one once; and the first page of each language, and no other, has structured data that says what the page says and names only addresses that exist |
| Contracts | The pages others link to (`/`, `/install/`, `/docs/`, `/remote-link/`, `/releases/`, `/signed-in/`, `/about/`, `/404.html`), the first page linking to `/install/` and `/docs/`, About's texts on data and terms in every language (`#remote-link-privacy`, `#remote-link-terms`, `#website-privacy`, `#website-terms`) and no legal page beside them, no e-mail address, release notes for every version in `site/releases.md`, `edge.json`'s preview gate, and `headers.json`: the response policy exactly `default-src 'none'` with the site's own scripts, styles and pictures (plus `frame-src` of the demo when `demo.launch` is `frame`, and `connect-src` of the catalogue when `marketplace.liveRefresh` is on), `nosniff`, `no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, HSTS for a year or more, hashed files cached for a year and pages for at most an hour |
| The preview | `tools/serve.mjs` sends every header on every answer, redirects an address without its slash and keeps the query, answers 404 with the 404 page, 400 for an address it cannot read and 405 for a method it does not take, and never redirects to another host |
| In a browser | `tools/check-browser.mjs`, where Playwright is installed: no page wider than the window at 360 px, in English and the pseudo-languages; the header's links clear of the name and the tools at 900, 1000, 1100 and 1440 px, on every localized page of each; on `/ar-xb/` the first mark of the memory bar's scale and of the comparison's at the right of the last, on `/` at the left; every figure (its word, number and unit) within its column at 360, 800 and 1440 px in Technical, on every page with figures in every language; under touch, every link that stands alone (not in a sentence) at least 44 px high as a finger meets it, on the site's own pages; the first page's films at 1440 and 390 px: nothing of them fetched before Play, the keyboard reaches Play and the time bar, the family film plays in Simple and pauses when scrolled away (and stays paused), Technical removes it and plays the technical film with its pictures, `/de/` and `/ar/` play it with that language's words and fetch only that language's script of words, `/ar/` right to left, and no error in the console and no refusal of the response policy; the language a page opens in: browsers in many languages at the first page, a page with a query and a hash, a German page, a document, the release notes and the 404 page end where they should, draw nothing in English on the way and keep nothing, Back leaves the site, a chosen language wins, and a browser that keeps nothing or runs no script stays; the way to the live demo against a stand-in for its door (`tests/demo-door.mjs`): with the keyboard alone, on a phone, without JavaScript, when the demo does not answer, says to wait or has no password; the longest password and Copy within their field in every language |

The workflow `.github/workflows/check.yml` runs `sh tools/check.sh` on every
pull request and every push to `main`, with Node.js 24, the stand-in
documents and the copies of the catalogue and the release
(`HOMESM_WEBSITE_OFFLINE=1`); it reads the repository and nothing else. The
workflow `.github/workflows/deploy.yml` publishes every merge to `main` whose
check has passed, after the check on HomeSM's documents; it is off until it
is switched on ([docs/deploy.md](docs/deploy.md)).

## What is where

| Path | What it holds |
|---|---|
| `site/pages/*.mjs` | the page modules: `/`, `/features/`, `/compare/`, `/download/`, `/marketplace/`, `/demo/`, `/about/`; adding a page is adding a file ([docs/design.md](docs/design.md)) |
| `site/pages/**/*.html` | the pages kept as HTML, in English: install, HomeSM Remote Link (`/remote-link/`), signed-in, the 404 page |
| `site/components/` | the layout, header and footer, and the shared pieces of a page: hero, section, chip, button, card, figure and figures, frame, frame stack and screenshot, tabs, a switch over one stage, under the hood, the Simple / Technical switch, code box, "From away", icons, the logo; `art/` the drawings, `download/` and `demo/` the pieces of one page each |
| `site/i18n/` | `locales.json`, the languages, and a folder of texts for each ([docs/languages.md](docs/languages.md)) |
| `site/data/` | the facts the pages show, one file per subject; `site.json` holds the site's switches, `links.json` the addresses on other hosts a page may link to |
| `site/assets/` | the icon, pictures, and `css/`: the parts of the shared style sheet, and in `css/pages/` the sheet of each page that has one of its own |
| `site/scripts/` | `theme.js` and `site.js`, which every page behind the preview gate loads; `language.js`, which the pages in several languages load ([docs/languages.md](docs/languages.md)); `demo.js` (the demo page), `spy.js` (the features and the comparison page) and `compare.js` (the comparison page), which the pages that need them name; `house.js` and `many-homes.js`, the first page's drawings; `film-player.js`, which plays its films; `signed-in.js` |
| `site/assets/film/`, `site/data/film.json` | the first page's two films, their style sheets, their words in each language (`words/`), the technical film's pictures the site lacks and the stills of each language (`stills/`), written by `export-web.mjs` of `homesm-social` and not edited here ([docs/design.md](docs/design.md), "The films") |
| `site/releases.md` | the release notes of HomeSM and of the programs of HomeSM Remote Link's servers, from which the pages under `/releases/` are made |
| `site/robots.txt` | the text of `/robots.txt`, the same on every host of the project |
| `tools/build.mjs` | the build; its parts are in `tools/lib/` |
| `tools/lib/` | `html.mjs` (the template tag), `texts.mjs` (languages and texts), `documents.mjs`, `diagrams/` (the documents' Mermaid diagrams, drawn when the site is built), `releases.mjs`, `assets.mjs`, `pages.mjs`, `catalogue.mjs`, `release-index.mjs`, `remote.mjs`, `hosts.mjs`, `search.mjs` (robots words, `robots.txt`, `sitemap.xml`), `files.mjs` |
| `tools/serve.mjs` | the local preview |
| `tools/check.mjs`, `tools/check/`, `tools/check.sh` | the check: `check.mjs` lists its steps in order, `tools/check/` holds the rules and the steps by subject (`common.mjs` what they share, then `build`, `pages`, `diagrams`, `search`, `languages`, `files`, `truth`, `css`, `scripts`, `weight`, `used`, `headers`, `signed-in`, `server`) |
| `tools/check-browser.mjs` | the checks in a browser, with the Playwright of `tools/shots` |
| `tools/app-words.mjs` | reads the labels of the app that the site quotes, in every language, from a checkout of homesm ([docs/languages.md](docs/languages.md)) |
| `tools/shots/` | the screenshot tools, with their own `package.json` ([tools/shots/README.md](tools/shots/README.md)) |
| `.github/` | the workflow that checks every pull request (`workflows/check.yml`) and the dependency bot's settings (`dependabot.yml`) |
| `.npmrc` | `ignore-scripts=true`: no package's install script runs |
| `tests/fixture/` | a small set of documents, pages and assets the check builds first; its `docs` folder is also the public stand-in of HomeSM's documents |
| `headers.json` | the response headers every host that serves the site must send; the infrastructure reads this file |
| `edge.json` | what the edge in front of the site leaves outside the preview gate; the infrastructure reads this file |
| `docs/design.md` | how a page is made: page modules, components, classes, tokens, the style sheets |
| `docs/languages.md` | the text format, keeping the languages in line with English (the lock and `tools/i18n-sync.mjs`), how a language is added and goes live, the pseudo-languages |
| `docs/deploy.md` | how the site is published and what the host must do |
| `docs/signed-in.md` | what the page `/signed-in/` is for, what it receives and what it does |

The only package it uses is the Markdown renderer `markdown-it`, pinned to an
exact version in `package.json` and `package-lock.json`.

## What the site keeps to

- **Nothing on a page is untrue today.** What the site claims about
  platforms, boards, connections and integrations is a row of data in
  `site/data/` with a status, shown as a chip: Ready (Available once a
  release is public), Preview, Coming soon or Planned ([docs/content.md](docs/content.md)).
  `site.json` says whether a release is public
  (`release.published`), whether the demo is open (`demo.status`) and
  whether the source is public (`source.public`); while no release is public,
  no page links to a download.
- **Search engines and AI bots may read it.** `site.json`'s `index` is
  `open`: the build writes `index, follow` on every page but `/404.html` and
  `/signed-in/`, a `robots.txt` that lets every crawler in, and
  `sitemap.xml`. For AI assistants it writes `llms.txt`, a short guide made of
  the English pages' titles and descriptions, and the first page of each
  language says in structured data (schema.org) what HomeSM is, its version,
  systems and licence. Both are made from what the site already holds
  (`tools/lib/search.mjs`), so no one keeps them by hand. With `index`
  `closed` neither is written, every page has the robots tag with the five
  noindex words, every response the same words in `X-Robots-Tag`, and
  `robots.txt` disallows everything. The infrastructure has a value of its
  own that must say the same ([docs/deploy.md](docs/deploy.md)).
- **No page asks for a password.** The demo page shows this week's password
  of the live demo, which the demo asks for. The edge in front of the
  site can ask for one shared name and password (the preview gate, a setting
  of `homesm-infra`, which is off). `edge.json` names the two things it never asks for:
  `/robots.txt` and the page `/signed-in/` with the files it loads, which
  the build puts under `/signed-in/assets/`.
- **The scripts are files and send nothing of the visitor's.** No page holds
  script or style text, and the response policy allows only the site's own
  files and, for a script, the demo's host: `demo.js` asks it for this week's
  password when the visitor presses the button, without a cookie, and keeps
  the password in the page alone. `theme.js`
  sets the remembered theme before the page is drawn; `language.js` opens an
  English page in the visitor's language; `site.js` adds the
  comforts every page has, and a behaviour only one page needs is a script
  of that page (`demo.js`, `compare.js`); the browser keeps `theme`, `depth`,
  `lang` (a language chosen in the menu) and whether the language offer
  was dismissed. `/signed-in/` loads its own script and no other
  ([docs/signed-in.md](docs/signed-in.md)): it treats everything in the
  address as a stranger's text, makes no request, never sends the browser
  elsewhere and keeps nothing.
- **Every text can be translated.** A page module's sentences are in
  `site/i18n/`; a name that is never translated is marked `translate="no"`.
  English is at the root, every other language under its tag.
- **The documents come from `homesm`.** The build renders every page at the
  top of its `docs` folder and those in `remote-access`, `contracts`,
  `modules` and `development`; other folders, such as `research`, are left
  out, and so are `contracts/remote-access-protocol.md` (for those who work on
  that code) and `development/security.md` (it sends
  reports to a mailbox and a `security.txt` the service does not have). The
  list beside a document has every way in from away in one group, Remote
  access, with the Tailscale, WireGuard and Dynamic DNS modules in it
  (`LISTED_WITH` in `tools/lib/documents.mjs`); only the document about HomeSM
  Remote Link leads to `/remote-link/`, its price and its terms. A link between two rendered
  pages leads to the page on the site. A link to a file that is not on the site is shown as a plain
  path, or leads to the repository when `HOMESM_SOURCE_URL` holds its address.
  A Mermaid diagram of a document is drawn when the site is built, by the
  site's own code, as a drawing in the page with its text under it; one it
  cannot draw fails the build with the document and the line
  ([docs/design.md](docs/design.md)).
- **The service's names in the documents.** HomeSM's documents name the
  service's domains, `home-sm.com` and `myhome-sm.com`. The hosts a page may
  name under `home-sm.com` are `www`, `account`, `api`, `mcp` and `demo`, and
  each relay, as `<letter>.<group>.relay`, such as
  `a.eu1.relay.home-sm.com`; `isServiceHost` in
  `tools/lib/hosts.mjs` says so. The documents' examples use `brand.example`
  and `mybrand.example`, which lead nowhere. The build shows the documents'
  names as they are written, and the check refuses a page that names another
  host under `home-sm.com` or gives an e-mail address.
- **A release needs nothing here.** The version, the date, every file's
  address, size and checksum and the link "Release notes" come from HomeSM's
  list of stable releases each time the site is built, and
  `.github/workflows/new-release.yml` has it built within about half an hour
  of a release ([docs/deploy.md](docs/deploy.md)). "Release notes" leads to
  the release on GitHub.
- **The release notes told by hand are one file**, `site/releases.md`: under `## HomeSM` a heading for each
  version, the newest first, which becomes the page `/releases/<version>/`;
  under `## HomeSM Remote Link servers` a
  heading `<program> <version>` for each version of `homesm-relay` and
  `homesm-fetch`, which becomes the part `#<program>-<version>` of
  `/releases/servers/`; `/releases/` lists them all. An entry holds text,
  lists, code and links to the site's own pages, and no heading or picture;
  the build refuses a file that does not keep to this, and the rules are at
  the top of `tools/lib/releases.mjs`. The address of a version's page ends
  with a slash: the host takes an address whose last part holds a dot for a
  file. A version without an entry is listed on `/releases/` with its page on
  GitHub while it is the newest.
- **Commands are not copied by hand.** Every command on the install page,
  and the Docker command of the Download page, is read from `running.md`
  when the site is built. A page names each code block by its heading, its
  place under it and a piece of text it must hold (the mark
  `{{running:…}}` of a page kept as HTML, `ctx.running` of a page module),
  and the build fails when `running.md` no longer has the command or has
  another one in that place.
- **The prices are the service's.** The HomeSM Remote Link page states the
  prices Stripe charges, EUR 2.99 a month or EUR 24.99 a year for a home, plus
  VAT where it applies, written on the page itself; the terms link to it.
- **Data and terms are on About, and nowhere else.** There are no legal pages.
  About holds four short texts, folded away and in every language: the
  privacy and the terms of use of HomeSM Remote Link (`#remote-link-privacy`,
  `#remote-link-terms`, where the account pages and Stripe's pages link to),
  and what this website does on a visit and its terms (`#website-privacy`,
  `#website-terms`). They are plain words that bind: they say what each part
  of the service keeps and for how long, as `homesm-remote-link`'s `docs/`
  (`data.md`, `account.md`, `web.md`, `relay.md`) and `homesm-infra`'s
  settings have it, and what the account service does with a subscription. A
  change there, to the providers or to the company in `site/data/site.json`
  changes these texts and their date (`REMOTE_DATE` in `about.mjs`) with it.
  The project has no address to write to: no page gives an e-mail address, and
  the build refuses a `mailto:` link. The company that provides Remote Link
  stands in its two texts, with its postal address (`site/data/site.json`).

## The project map

How this repository fits with the others is on the profile page of the
organisation's `.github` repository.

## Licence

Apache-2.0, see [LICENSE](LICENSE).
