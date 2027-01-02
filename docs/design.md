# How a page is made

A page of the site is a JavaScript module that returns HTML through an
escaping template tag. The build finds the modules by reading
`site/pages/`, renders each in every language it is built in, puts the
result in the frame of the layout and writes it into `dist/`. There is no
framework and no other template system.

A page composes the components below and the classes of the shared style
sheet; it rarely needs a style of its own, and then has a small sheet of
its own ("The style sheets", below). The look is that of requirements 6:
calm, exact, a little luminous; large quiet type, hairlines, generous
space, line drawings, and light only where something is alive. Both themes
are made with the same tokens.

## A page module

`site/pages/<name>.mjs` exports:

| Export | What it is |
|---|---|
| `path` | the English address, such as `'/features/'`; `'/'` for the first page |
| `namespaces` | the text files the page uses besides `common` and `facts`, which every page has: `['features']` reads `site/i18n/<tag>/features.json` |
| `localized` | `true`: built in every live language, under `/<tag>/`; `false`: English only |
| `scripts` | optional: file names in `site/scripts/` the page loads besides `theme.js`, `language.js` and `site.js`, such as `['spy.js']`. A behaviour only one page needs is a script of that page |
| `render(ctx)` | returns `{ title, description, body, bodyClass }`; `body` is an `html` result; `bodyClass` holds `page-<name>`, which loads the page's own sheet when `site/assets/css/pages/<name>.css` is there |

```js
import { html, chip, section, nt } from '../components/index.mjs';

export const path = '/example/';
export const namespaces = ['example'];
export const localized = true;

export function render(ctx) {
  const { t } = ctx;
  return {
    title: ctx.pageTitle(t('example.meta.title')),
    description: t('example.meta.description'),
    bodyClass: 'page-example',
    body: html`${section({
      id: 'boards',
      title: t('example.boards.title'),
      body: html`<p>${nt('Milk-V Duo S')} ${chip(ctx, 'planned')}</p>`,
    })}`,
  };
}
```

Adding a page is adding a file. Two pages with one address fail the build.

### ctx

| Field | What it gives |
|---|---|
| `ctx.locale` | `{ tag, name, dir, intl, pseudo }` of the language being built: `intl` is the tag `Intl` writes its numbers, dates and names in (`'en'` for a pseudo-language), `pseudo` whether it is one of the pseudo-languages |
| `ctx.t` | the texts: `t(key, vars)`, `t.html(key, { parts, links, vars, count })` (the one way to put markup into a text), `t.rich(key, { links, vars })`, `t.n(key, count, vars)`, `t.list(key, vars)`, `t.has(key)` ([languages.md](languages.md)) |
| `ctx.pageTitle(title)` | a page's title with the site's name after it, as the language writes it (`common.site.title`, "{page} · {product}") |
| `ctx.data` | every `site/data/<name>.json` as `ctx.data.<name>` (a dashed name also in camelCase: `remoteAccess`), `undefined` when the file is not there; `ctx.data.catalogue` and `ctx.data.release` as below |
| `ctx.site` | `site/data/site.json`: the switches |
| `ctx.href(path)` | the address of another page in the same language; the English page when that page is English only. Keeps an anchor: `ctx.href('/docs/running/#where')` |
| `ctx.absolute(address)` | the address with the site's origin before it |
| `ctx.asset(name)` | the hashed address of a file under `site/assets`, such as `ctx.asset('img/og.png')`; an error when there is none |
| `ctx.hasAsset(name)` | whether there is one |
| `ctx.number(value, options)`, `ctx.date(value, options)`, `ctx.list(items, { type })` | a number, a date, or words joined as a list ("a, b and c") in the page's language (`Intl`); a pseudo-language accents the date and the list |
| `ctx.running(heading, n, mustHold)` | the `n`-th code block (from 1) under that heading of `running.md`, as text: `codeBox(ctx, ctx.running('In Docker', 1, 'docker run'))`. The build fails when there is no such block or it does not hold `mustHold`, as with the mark `{{running:…}}` of a page kept as HTML (`runningBlock` in `tools/lib/pages.mjs` does both) |
| `ctx.sheets(bodyClass)` | the style sheets a page with that body class loads; the layout uses it |
| `ctx.alternates`, `ctx.languages` | the page in the other live languages: for the head, and for the language menu |
| `ctx.page` | `{ path, url, localized }`: the English address and the address being written |
| `ctx.warn(message)` | a warning the build prints once at its end |

`ctx.data.catalogue` is `{ issued, items: [{ id, name, summary, kind, level,
author, version, languages }], source }` and `ctx.data.release` is
`{ version, released, notes, files: [{ platform, name, url, size, sha256 }],
source }`, with `source` `'live'` when the build read the host and `'copy'`
when it took `site/data/catalogue.json` or `site/data/release.json`. Either
is `undefined` when neither can be read. `released` and `issued` are ISO
8601 times. A file of a release that is built and not yet published has its
`name` and `size` and a `url` of `null`, so a page can show it; it is never
a link.

### The template tag

`tools/lib/html.mjs`:

- ``html`<p>${text}</p>` `` escapes every value, unless it is itself an
  `html` result or `raw(markup)`. An array is joined; `null`, `undefined`
  and `false` put nothing in.
- `raw(markup)` puts markup in as it is; it is for markup the build made,
  never for a text.
- `nt(text)` wraps a name that is never translated (a product or brand name,
  code, a unit) in `<span translate="no">`, so the check can tell it from a
  forgotten sentence.

### Pages kept as HTML

`site/pages/**/*.html` are pages in English that keep their own markup: the
install guide, `/remote-link/`, `/signed-in/` and the 404 page. Each starts with a comment:

```html
<!--
title: Install HomeSM
description: How to install HomeSM on an SMHUB, a Linux machine or a Windows PC.
script: signed-in.js
-->
```

`script` is optional, and so is `class`, more classes for its body. The
address is the file's path (`install.html` is `/install/`, `404.html` is
`/404.html`), and its body class is `page-` and the file's name without
`.html` (`page-install`, `page-404`, `page-remote-link`), so a page kept as
HTML can have a sheet of its own. Such a page may use the marks
`{{demo}}`, `{{running-code:<text>}}` and
`{{running:<heading>:<n>:<text>}}`, which take commands from `running.md`
(the rules are in `tools/lib/pages.mjs`). Its body is a `<div class="wrap
prose">`.

## The layout

`site/components/layout.mjs` puts every page in one frame:

- `<html lang dir>`, the title and description, the canonical address, for a
  page built in several languages a `link rel="alternate" hreflang` for each
  live language and `x-default` for English, the robots tag (the five
  noindex words, or `index, follow` when `site.json`'s `index` is `open`),
  the icon, the shared style sheet and the page's own after it,
  `theme.js` as a blocking script (and `language.js` before the style sheets
  of a page in several languages), `site.js` and the page's own scripts
  deferred, and the Open Graph tags (with `og:image` when
  `site/assets/img/og.png` exists);
- a skip link to `#_main`;
- the header (`header.mjs`): sticky, 64 px, on frosted glass with a hairline
  under it. The mark and the name, the links Home, Features, Compare,
  Marketplace, Live demo and Docs (the page being read in ink with a small
  accent dot under it), then the GitHub mark, the globe that opens the
  languages (when more than one language is live), the light/dark switch,
  each a round 40 px button named by its `aria-label`, and the small
  Download button. The bar's columns are the name and the tools at the
  width they need and the links in the rest, centred in it, so the three
  never overlap. Below 1100 px the links, and Download among them
  (`.nav-sheet`), fold into one sheet that slides
  from the top, with the name and a close button at its head, and a language
  button and GitHub at its foot, and the live demo's link stands in the
  header's line too (`.header-demo`), so a phone shows it at once; up to
  480 px it takes the place of the GitHub mark and of Download. `site.js` folds them earlier wherever a language's
  links would not fit (it measures the bar and sets `data-nav-fold` on the
  header). The sheet is a `popover` element with plain links, so it works
  without script; while it is open `site.js` makes the page behind it inert,
  so the focus stays in it, and Escape gives the focus back to the menu
  button;
- the list of languages, written once on a page (`languageMenu` in
  `header.mjs`): a `popover` element, `#lang-menu`, with a link to the page
  in each live language, by its own name, with its name in English small
  and quiet under it, in the alphabetical order of those English names. The header's globe, the sheet's
  language button and the footer's language button all open it
  (`popovertarget`), so it works without script. It stands beside the button
  that opened it, below or above it, where there is more room, where the browser
  anchors a popover to its button, and under the header elsewhere. It is
  never higher than that room, so its last language can be scrolled to on
  a phone; more than eight languages stand in columns. Each name
  keeps its language and direction on a span inside its link, so every
  link stands at the start of the list's line. The `hreflang` links of the
  head stay as they are;
- the line that offers the visitor's language where a page is in another
  (docs/languages.md, "The language a page opens in"), filled by `site.js` with words it fetches
  then (`offers.js`, made by the build): a card
  that floats at the foot of the window, so it moves nothing on the page;
  dismissing it moves the focus to the page;
- `<main id="_main">` with the page;
- the footer (`footer.mjs`): on the surface in light and on the page's own
  black in dark, so a sunken band before it stands apart, the mark,
  `common.footer.tagline`, what the name stands for
  (`common.site.meaning`) and HomeSM's own places by their icons
  (`site.json`'s `social`), the columns Product, Explore and Project, then the language button (the globe, "Language" and the page's language
  by its own name), the line of the provider, the licence and the
  trademark line.

A page outside the preview gate (`edge.json`, today `/signed-in/`) loads its
files from its own `assets/` folder and loads only the scripts it names: no
`theme.js` and no `site.js`.

## Components

From `site/components/index.mjs`. Each returns an `html` result. A text a
component is given is a text of the page (`t(...)`) or a name in `nt()`.

### hero

```js
hero({ id = 'top', eyebrow, title, lead, note, actions, aside, visual, backdrop, className })
```

The page's first section and its one `h1` (with the id `id`), in the
display size. `note` is one sentence under the lead, such as what the name
stands for on the first page. `actions` is a row of buttons; `aside` stands under them (the
Simple / Technical switch, a notice, a line); `visual` is a frame, a frame
stack or a drawing, beside the text from 1024 px (six columns each) and
under it on a narrower screen; `backdrop` is a drawing that stands behind
the whole hero, faded out at its edges by a mask and hidden from screen
readers. Behind everything
lie a faint dot grid that fades out and a soft glow, near the visual when
there is one; they are the style sheet's. The hero is clipped at its sides
only, so the shadow and glow of a frame at its foot fade out below it.
Beside a visual the headline keeps to its column (at most 4.75rem and
14cqi of the text's column).

The first page's hero keeps an empty room (`.hero-house-room`) as its
visual: its house drawn in lines (`house.js`) stands in the backdrop, in
that room under the text on a phone and across the whole hero from 1024
px, where it reaches under the text from the end of the line with its lines
there faint (a mask, mirrored for right to left). The room holds the
button that pauses it (`.hero-motion`, 44 px, at the room's end corner)
and the hidden list of its tags' words.

The first page's section on many homes (`#unique`) opens, in Simple and
Technical alike, with a stage (`.homes-stage`, a panel over the four
cards) for the animation of many homes (`many-homes.js`): 3:4 on a phone,
where the camera looks along the street, 4:3 from 40rem and 16:9 from
64rem. It holds the homes diagram, which is all there is without scripts
(then the stage is only as tall as the diagram); once the animation
draws (`.has-homes`), the diagram is hidden from sight only, so a screen
reader still has it. The stage also holds the button that pauses the
animation (`.homes-motion`, 44 px, in its end corner) and the hidden list
of the words it draws (`.homes-words`).

Under the first page's hardware, in both views, stands the fastest way to
start (`.home-start`), two cards in one place (`.start-card`): the computer
you already have, and an SMHUB. Two tabs choose, and they turn by
themselves (`data-tabs-motion`, "Motion" below), so both are seen; both
cards take the height of the taller one, so nothing under them moves.
Each holds the drawings and names of its machines (`.start-hubs`, in one
row at every width, so the card stays low) with HomeSM as a line of what
the visitor meets there at their foot (`.start-app`, drawn and hidden from
a screen reader), two numbered steps (`.start-steps`), what it has for
radios, the same in detail (`.start-note`) and one link. Without scripts
the cards stand one under the other.

One link of the header stands out (`HIGHLIGHTED` in `header.mjs`, the live
demo; `.nav-lit`): the accent's colour with the small glowing dot of a
status that is ready, in the header's line a tinted pill, on a phone too
(`.header-demo`).

### section

```js
section({ id, eyebrow, title, lead, body, band, center, className })
```

A section of a page: its `h2` (with the id `id`, which names the section),
an optional eyebrow and lead, then `body`, inside the page's width. `band`
sets it on a full-width band of the sunken colour with a faint glow at its
top; `center` centres its head. Sections stand `--section-gap` apart, and
each part of one rises into place as it enters the view where the browser
ties animations to scrolling and motion is not reduced. On the six main
pages every section carries an eyebrow of one or two words, from the
page's texts.

### chip

```js
chip(ctx, status)
```

The status chip, `status` one of `available` (Ready while no release is
public, Available once one is), `public` (Available whatever the release:
a thing out in the open today), `testing` (For testing now), `soon`
(Coming soon), `planned` (Planned), as [content.md](content.md) says: a pill with a 6 px dot
in the status's colour, the text in monospace, on a wash of that colour.
Its text is never in upper case. Available's dot glows a little.

The other helpers of `site/components/parts.mjs`, which a page imports from
there:

| Helper | What it gives |
|---|---|
| `chipLine(ctx, status, text)` | a chip and a line beside it (`.soon-line`) |
| `stageChip(ctx, stage)` | the chip of a part's stage, `production`, `candidate` or `dev` (`common.stage`), as wide and quiet as a status chip |
| `memoryParts(ctx)`, `freshNote(ctx)` | the blanks `{zigbee}` and `{all}` of the texts about memory; the sentence on what a new home without devices takes, nothing until `newHomeMb` is in `footprint.json` |
| `readyLine(ctx)` | while no release is public, the line that says what Ready means, beside a Ready chip; nothing once one is |
| `row(ctx, file, id)`, `field(ctx, file, row, name)`, `statusOf(ctx, id)` | a row of a data file, a field a page needs, the status of a row of `status.json`; each fails the build with the file, the row and the field when it is missing |
| `archName(ctx, arch)` | an architecture's name from `architectures.json`, with non-breaking hyphens |
| `measure(ctx, value, unit)`, `measureText(...)` | a number with its unit (`'megabyte'`, `'gigabyte'`) in the page's language, never translated, as markup or as text |
| `figureValue(ctx, value, unit, { words })` | a figure's value, its unit small, and with `words` a text such as `common.figure.about` ("about {value}") around it |
| `languageNames(ctx, tags)` | the names of languages in the page's language, joined as a list |
| `startButtons(ctx)` | the two buttons of the first page's and Features' hero: the live demo (`/demo/#open`, which shows its password at once) or, while it is not open, the tour, and Download |
| `closing(ctx, { className })` | the band that ends the first page and Features: headline, a lead for what a visitor can do now, the buttons, the docs |

### button

```js
button({ href, label, variant = 'primary', small, icon, arrow, external, newTab, data, className })
```

A link that looks like a button, on a pill. `variant` `'primary'` (the
accent, with a hairline of light at its top; on hover a soft glow ring and a
1 px lift) or `'quiet'` (a hairline; on hover the surface). `small` makes it
36 px high (44 px where it is touched). `icon` is an icon before the label;
`arrow: true` puts an arrow after it that moves 2 px on hover, mirrored in a
right-to-left page. `external` adds `rel="external noopener noreferrer"`,
`newTab` `target="_blank"` and, without `external`, `rel="noopener noreferrer"`; `data` becomes `data-*` attributes (`{
demoGo: true }` is `data-demo-go`). `href` is `/…`, `#…` or
`https://…`; anything else fails the build.

### card

```js
card({ title, body, chip, icon, href, level = 3, className, id })
```

A card on the surface, a hairline round it, 24 px corners, 28 px inside.
`icon` is the name of an icon or a drawing (an `html` result), set in a
44 px rounded square at its top; `chip` is a `chip(...)`; `body` the rest
(its paragraphs in the secondary ink). With `href` the whole card is the
link: it lifts 2 px and its border leans to the accent on hover and focus.
`level` is the heading's level, 2 to 6. The chip stands at the top, before
the title: in the icon's row, at its end, when the card has an icon, else
on a row of its own; where cards side by side mix cards with a chip and
without (in `.grid`, `.grid-2` to `.grid-4`, from 40rem), the title of a
card without one keeps the chip's row, so the titles line up. `--card-pad`
is the room inside a card, `--card-chip-gap` the space under its chip.

### figure, figures

```js
figure(ctx, { value, unit, caption, note, noteHref })
figures(ctx, items, { className })
```

A large number in the display face, tabular, with an optional `unit`
(smaller, in the secondary ink), a `caption` and a footnote mark `note` that
links to `noteHref`. The value and the unit are one isolate (`bdi`), so a
page written right to left keeps "~50 MB" in one piece and in its order. `value` and `unit` are names (`nt('50')`, `nt('MB')`)
or `html`; a word in the value, such as "from" or the "+" of a figure counted at least, is
`<span class="figure-word">` (it carries its own space; one that a language
writes after the number with a space has `figure-word-after` too), and the number with
its unit `<span class="figure-amount">`; where the column is too narrow for
both, the word stands on a line of its own over the number. `figures` sets
`items` (each the options of `figure`) in a strip between two hairlines,
parted by hairlines, one row from 48rem and two by two on a phone.

### shot, frame, frameStack

```js
shot(ctx, id, alt, { size, priority })
frame(ctx, id, kind = 'browser', alt, { tilt, phone, size, priority, className })
frameStack(ctx, desktopId, phoneId, alt, { tilt, priority, className })
```

`shot` is the light and the dark picture of a screenshot of
`site/data/shots.json`, of which the page shows the one of its theme
(`data-theme` when the visitor chose one, else the system's setting); both
load lazily, so the browser fetches only the one it shows. The `src` is the
1x picture; the `srcset` names both files by their widths (`1440w`,
`2880w`) and `sizes` says how wide the frame is drawn, from the shot's kind
and `size` (`'half'`, beside text, the default; `'wide'`, the page's width;
`'thumb'`, a card in a row of three), so a phone never takes the largest
file. `priority` is for the picture of the first screen: a `<picture>`
whose sources follow the system's setting loads at once with
`fetchpriority="high"`, and the two lazy copies beside it stand in when
the visitor chose the other theme. A shot that is not in the list, or one
without its `width` and `height`, fails the build with the page and the id.

`frame` puts a shot in a browser frame (`'browser'`: 16 px corners, a 36 px
bar with three quiet dots and an empty address, the picture filling the
rest exactly), a phone frame (`'phone'`: 44 px corners, a 10 px bezel, a
small pill at the top over a status bar, the picture under it) or a tablet
frame (`'tablet'`: a tablet on the wall, held landscape; an even dark bezel
of 1.125 em, 1.75 em corners, no buttons, a faint camera dot in the middle
of the long top edge, the picture inside with 0.5 em corners, sized from
the shot's width and height; in em of its own font size, so a page sets
its size with `font-size`). All float on a soft shadow in light and a
faint glow in dark. `tilt` leans the frame
back a little in space, for a hero; it lies flat below 1024 px and when
motion is reduced.

`phone` names the same screen on a phone: `frame` then writes a browser
frame and a phone frame (`frame-duo`), and a phone (below 48rem) shows the
phone's, so its text can be read; with `priority` both frames hold the same
`<picture>`, so only the file the window shows is fetched, and only the
browser frame's asks for it early (`fetchpriority="high"` is on one picture
of a page).

`frameStack` is a browser frame with a phone frame over its lower corner at
the end of the line, the phone a quarter of the stack's width. `alt` is the
text of the desktop picture, or `{ desktop, phone }`; with one text, the
phone's picture is taken as part of the same picture (`alt=""`).

`shots.json` holds `{ "shots": [{ "id", "kind": "desktop" | "phone" | "tablet",
"width", "height", "files": { "light": { "1x", "2x" }, "dark": { "1x", "2x" }
} }] }`, the files being paths under `site/assets` (`img/shots/…webp`).

### tabs

```js
tabs({ label, items: [{ id, label, body }], className })
```

A segmented control over panels: a pill track on the sunken colour, the
chosen tab a raised pill. `label` names the list. Without script the tabs
are links to the panels, which stand one under the other; `site.js` makes
them tabs, with the arrow keys, Home and End; an address that names a
panel, or something in one, chooses its tab. On a phone the track scrolls
sideways and fades at the end that has more. A panel fades in when it is
chosen. The screenshot tour uses frames as panels.

### stageSwitch

```js
stageSwitch({ id, label, states: [{ key, tab, caption, picture }], className })
```

A switch over one stage, for two or three states of one thing: the app and
the wall, day and night. The switch is built like the Simple / Technical
switch; the stage holds every picture in one place and shows the one of the
chosen tab (`:has`), its caption under it. The captions are the panels of
the tabs of `site.js` (`id-key`, so an address that names one chooses its
tab). The picture leaving fades out while the chosen one fades in; a block
sets how through `className` and the custom properties `--stage-props`,
`--stage-in-duration`, `--stage-in-delay`, `--stage-out-duration`,
`--stage-out-delay`, `--stage-easing` and `--stage-out-opacity`: on the first
page the browser frame shrinks into a tablet (the wall panel), and the night
comes in over the day (the plan). Without script, or without `:has`, each
state stands with its caption above its picture, one under the other; with
reduced motion only the chosen one shows, at once (`stage.mjs`). Where the
tabs do not fit, their track scrolls sideways. On the first page the editors
put the caption above the picture, so an address that names a state lands
on it.

### hood, depthSwitch

```js
hood(ctx, body, { label })
depthSwitch(ctx)
```

`hood` is the technical layer of a section: a `details` whose summary is
"Under the hood" in monospace (`label` replaces it) with a chevron that
turns; its body on the sunken colour with an accent line at the start of
the line. A table or a command wider than the body scrolls inside it; the
hood clips only its height as it opens. `depthSwitch` is the Simple /
Technical switch: a visible label, "Show:", that names the group, and a
small segmented control that opens or closes every hood of the page; a
page has one, and `site.js` shows it (`controls.mjs`).

### codeBox

```js
codeBox(ctx, code, { label })
```

A command or a piece of code on the sunken colour, with a copy button that
`site.js` shows where the browser can copy. `label` names it for a screen
reader. The code is written left to right (`dir="ltr"`) on every page and
scrolls in its own box, fading at the end that has more; the button stands
beside it at the end of the line, or above it where the line is too narrow
for both, and never covers it. It says `data-copied` for a moment after a
copy, or `data-failed` when the browser refuses (`controls.mjs`).

### icon, mark, brand

```js
icon(name, { label, className })
mark({ size })
brand(ctx)
```

`icon` is a line icon on a 24-unit grid with a 1.5 stroke, in the colour of
the text around it; decorative unless it has a `label`. Its markup is its
shape: the stroke (no fill, `currentColor`, 1.5, round ends and corners)
is the style sheet's, set once in `art.css` for every `svg.icon`, `svg.art`
and `svg.art-part` and inherited by their parts, as for every drawing of
`site/components/art/`. An icon a page shows more than once is written each
time; there is no sprite. The icons:

| Kind | Names |
|---|---|
| Controls | `github`, `globe`, `sun`, `moon`, `menu`, `close`, `arrow`, `chevron`, `copy`, `download`, `external` |
| Things | `home`, `building`, `chip`, `laptop`, `server`, `radio`, `lamp`, `offline`, `users`, `spark`, `chat`, `rule`, `bolt` (the energy integrations, once one is shown), `refresh`, `package`, `contract`, `code`, `puzzle` |

`arrow` and `external` are mirrored in a right-to-left page. `mark()` is the
app's mark; `brand(ctx)` the mark and the name as a link to the first page.

## Classes

A page may use these classes in its own markup.

| Class | What it is |
|---|---|
| `.wrap` | the page's width (76rem) with its gutters |
| `.section`, `.section-head`, `.section-band`, `.section-center` | a section (as `section()` writes it), its head, the band, the centred head |
| `.hero`, `.hero-split`, `.hero-grid`, `.hero-text`, `.hero-visual`, `.hero-aside`, `.hero-backdrop` | the hero (as `hero()` writes it) |
| `.hero-house-room`, `.house-tags`, `.hero-motion`, `.hero-house`, `.has-house` | the first page's house in lines: the room kept for it, the hidden words of its tags, the button that pauses it (`.when-playing` and `.when-paused` its two icons), its canvas (`.on` once drawn) and the backdrop it is drawn in (pages/home.css, `house.js`) |
| `.homes-stage`, `.homes-words`, `.homes-motion`, `.homes-canvas`, `.has-homes` | the first page's animation of many homes: its stage, the hidden words it draws, the button that pauses it (the icons as `.hero-motion`'s), its canvas, and the stage once it draws (pages/home.css, `many-homes.js`) |
| `.grid`, `.grid-2`, `.grid-3`, `.grid-4` | grids of cards: `.grid` fills a row with cards of at least 17rem; the others hold two, three or four from 64rem (two from 40rem), one on a phone |
| `.grid-12`, `.span-3` to `.span-8` | the twelve-column grid from 48rem, where a child spans the whole row unless it says less; one column on a phone |
| `.eyebrow` | the label above a headline: monospace, upper case, in the accent, a short line before it; the same on every page (a glyph in it is not shown) |
| `.display`, `.headline`, `.lead`, `.aside` | the page's one large headline, a section's headline, the opening paragraph (40rem at most), a quiet line |
| `.actions` | a row of buttons |
| `.button`, `.primary`, `.quiet`, `.small`, `.button-arrow` | buttons; a `button` element may take them too |
| `.chip`, `.chip-available`, `.chip-soon`, `.chip-planned` | the status chip |
| `.card`, `.card-link`, `.card-icon`, `.card-title` | a card |
| `.figure`, `.figure-value`, `.figure-unit`, `.figure-word`, `.figure-note`, `.figure-caption`, `.figures` | the figure and the strip of figures |
| `.frame-browser`, `.frame-phone`, `.frame-tablet`, `.frame-bar`, `.frame-dots`, `.frame-address`, `.frame-screen`, `.frame-tilt`, `.frame-stack`, `.frame-duo` | the frames |
| `.shot`, `.shot-light`, `.shot-dark`, `.shot-auto`, `.shot-alt-light`, `.shot-alt-dark` | screenshots |
| `.hood`, `.hood-label`, `.hood-chevron`, `.hood-body` | under the hood |
| `.depth-switch`, `.depth-label`, `.depth-options` | the Simple / Technical switch |
| `.tabs`, `.tab-list`, `.tab`, `.tab-panel` | tabs |
| `.stage-show`, `.stage-switch`, `.stage-tab`, `.stage`, `.stage-caption`, `.stage-pic` | a switch over one stage (`stageSwitch()`), the container `stage-show` of its pictures |
| `.part-nav` | a long page's row of links to its parts, each a pill (`spy.js` fills the one being read); from 64rem it stays under the header |
| `.code-box`, `.copy-button`, `.copy-label` | a command with its copy button; also the code of `/signed-in/` |
| `.notice` | something the reader must know, with a warm mark |
| `.soon-line` | a chip and a line beside it |
| `.prose` | long text: the pages kept as HTML and the release notes |
| `.doc`, `.doc-body`, `.docs-layout`, `.docs-nav`, `.toc`, `.toc-title`, `.doc-top`, `.doc-source`, `.table-wrap`, `.repo-path` | the documents: from 80rem "On this page" stands open in a column of its own at the end of the line and stays in view; the disclosures turn the site's chevron; a row of the list is 44 px where it is touched |
| `.rank`, `.rank-1` to `.rank-5` | a rank in a document's table, under the heading "Simplicity": 1, the simplest, is green and 5 is orange (`--glow` to `--hard`); the number is always there |
| `.diagram`, `.diagram-frame`, `.diagram-text`, `.dg` and its parts `.dg-…` | a document's diagram, drawn from its Mermaid text ("The documents' diagrams", below) |
| `.icon-button` | a control that is an icon: round, 40 px, 44 px where it is touched |
| `.icon-directional` | an icon mirrored in a right-to-left page |
| `.lang-menu`, `.lang-button`, `.lang-switch`, `.lang-current` | the list of languages, the header's globe, the buttons of the sheet and the footer that open it, and the page's language on them |
| `.art`, `.art-part` | a drawing, and a drawing inside a diagram whose figure names it; both are drawn like an icon |
| `.visually-hidden` | text for a screen reader only |
| `body.page-<name>` | the page whose own sheet is `css/pages/<name>.css` |

## The scripts

Every page behind the preview gate loads `theme.js` (in the head, before
the page is drawn) and `site.js`; a page in several languages loads
`language.js` in its head too; a page names the others in its `scripts`.
The scripts any one page loads weigh at most 8 kB together, compressed. A
script that only draws (`house.js`, the first page's) is kept apart: a page
loads at most one, of at most 16 kB compressed, and it starts its work after
the page has loaded. A script that `site.js` fetches only as
its element comes within a screen of the window (named in
`data-load-script`; `ctx.laterScript(name)` gives a page its address) is
kept apart too, at most 12 kB compressed, and at most 16 kB when it only
draws (`many-homes.js`). The build publishes every script without the lines that
are only a comment and without indents; the files keep them.

| Script | Hook | What it does |
|---|---|---|
| `site.js` | `.site-header` | folds the links into the sheet where they do not fit (`data-nav-fold`); makes the page behind the open sheet inert |
| `site.js` | `[data-theme-toggle]` | the light/dark switch, `aria-pressed` when dark; remembered as `theme` |
| `site.js` | `[data-depth-switch]` with buttons `[data-depth-value="simple" \| "technical"]` | sets `data-depth` on `<html>`, opens every `details.hood` in Technical and closes them otherwise; remembered as `depth` |
| `site.js` | `[data-platform="windows linux"]` | marked `data-yours` when it names the visitor's system (`windows`, `macos`, `linux`, `android`, `ios`); its `[data-yours-label]` is shown; a `[data-platform-order]` list moves such children first |
| `site.js` | `[data-tabs]` | the tabs of `tabs()` and `stageSwitch()`, with the arrow keys, Home and End; the address's `#panel` chooses one; with `[data-tabs-motion]`, its pause button, they turn by themselves while `data-turning` is set (in the middle of the window, motion not reduced), at the end of the style sheet's animation `tab-turn` |
| `site.js` | `[data-copy]` | copies the text of the element it names, or the code of its `.code-box`; says `data-copied`, or `data-failed` when refused |
| `site.js` | `[data-in-view]` | marked `data-seen` once it is well in view, for a picture that moves once then (the memory bar's shimmer) |
| `site.js` | `[data-load-script]` | adds the script it names, a file of the site's own, once the element comes within a screen of the window (the stage of many homes); an element that is not shown (another view) never does |
| `language.js` | `link[rel="alternate"][hreflang]` | finds the visitor's language, chosen (`lang`) or the browser's, names it as `data-lang-wanted` on `<html>` and moves an English page on to it before it is drawn |
| `site.js` | `[data-lang-link]` | a language of the menu: choosing it is remembered as `lang` |
| `site.js` | `[data-lang-offer]` | offers the visitor's language once, in that language, on a page in another; dismissing it is remembered as `lang-offer` |
| `site.js` | `[data-film]`, its `.film` boxes | shows each film's `.film-play`; the first press marks the box `data-film-wanted` and adds the films' player (`data-player`), which starts it |
| `film-player.js` | fetched by `site.js` for `[data-film]` | plays the first page's films (below, "The films") |
| `house.js` | `[data-house-motion]` in a hero, which holds `[data-house-tag="<name>"]` | draws the first page's house in lines in the hero's backdrop, on a canvas, after the page has loaded: it builds itself, a car comes home, the garage opens, the post arrives, someone walks in, the lights, the blinds, the heating and the vacuum go to work, then the view from above; 40 seconds, again and again, only while the hero is in view and the tab shown. The words of its tags are the page's `[data-house-tag]` elements (a hidden list); the button, `hidden` until then, pauses and plays (`aria-pressed` while paused). It plays for every visitor, reduced motion included; its colours follow the theme. Without it the backdrop keeps its still drawing. |
| `many-homes.js` | fetched by `site.js` for `.homes-stage`, which holds `[data-homes-motion]` and `[data-homes-tag="<name>"]` | draws the first page's animation of many homes on a canvas in the stage: the hero's house at evening, lighter (walls, roof, windows, doors, garden, no rooms), then the camera rises over a neighbourhood where each home has its hub (a holiday cabin by a lake, the parents' flat, an office, a building of 24 flats) and every hub links to one phone, which lists the homes; from it the office's lights go off and the cabin's heating on, and each home answers; 30 seconds, again and again, only while the stage is in view and the tab shown. Every word it draws is the page's (a hidden list); the button, `hidden` until then, pauses and plays (`aria-pressed` while paused). It plays for every visitor, reduced motion included; its colours follow the theme (light added on dark, ink on light) and it is mirrored for right to left. Without it the stage keeps the homes diagram |
| `spy.js` | `[data-spy]` | its links to headings of the page: the one of the part under a line a third down the window gets `aria-current="true"` (a filled chip), and a row that scrolls sideways brings it into view. The features and the comparison page load it |
| `compare.js` | `.cp-fold`, `.cp-group` | on a window narrower than 48rem closes the tables of the comparison, so that its groups can be seen at a glance, and opens the one that a link or the address names (a group or a row); without it, and on a wider window, they are open. The comparison page loads it |
| `demo.js` | `[data-demo-door]`, the launch area `#open` of `/demo/` | after a press of `[data-demo-open]`, or at once when the address ends in `#open`: asks the demo at that address for a challenge, has `demo-work.js` solve it and shows the password it gets, with Copy and the link to the demo; says when the demo does not answer (Try again) or asks to wait (the button counts the seconds); a demo without a password is opened at once. The password stands in the page alone, for a day at most. The demo page loads it |
| `demo-work.js` | a worker `demo.js` starts (`data-demo-work`) | the work the demo's door asks for. Its `solve()` is the one of the door's own page, homesm's `crates/homesm-core/src/demo/door/page.js`: a change to one is a change to both |

A control that does nothing without its script is written with `hidden`,
and the script shows it.

### The films

The first page's section under the hero (`film()` in `site/pages/index.mjs`)
shows two short animated films: the family film in Simple, the film for
technical people in Technical. They
are made in the `homesm-social` repository (`source/film/`), as pages drawn
in code, whose every frame is a function of the film's time, and from which
its `render.mjs` makes the videos. That is their one source; the site holds
what `node export-web.mjs <a checkout of this repository>` (run there)
writes, and nothing of it is edited here:

| File | What it is |
|---|---|
| `site/assets/film/family.js`, `tech.js` | a film's scripts in one function, `window.HomesmFilm.family(root, options)` or `.tech(...)`, which makes the film in `root`; nothing else of it is global |
| `site/assets/film/family.css`, `tech.css` | its style sheets, with the rules of its place on the site (its `web.css`) |
| `site/assets/film/shots/*.webp` | the technical film's pictures of the app that the site does not have; it shows the seven it has from `site/assets/img/shots` |
| `site/assets/film/words/<film>.<tag>.js` | the words of a film in one language of `locales.json`, each a script of its own, made from that repository's `text/<film>/<tag>.json` (where its words are edited, English the master) |
| `site/assets/film/stills/<film>-<wide\|tall>.<tag>.webp` | a still of each film in each shape and language (a still shows the film's words), rendered from the film |
| `site/data/film.json` | where all of it is, for the page |

To bring in a changed film, run the export again into the checkout, build,
look at the section, run the check and commit what it wrote.

Nothing of a film loads with the page. The section is the films' block
(`data-film`, with the player's address in `data-player` and the words of
the time bar in `data-pause`, `data-replay` and `data-time`; Play's is the
Play button's own). Each film is a `.film` box (`data-name`; `data-js`,
`data-css` and `data-pics` its script, sheet and pictures; `data-words` the
script of its words in the page's language and `data-lang` that language,
English's in a pseudo-language) holding its still in the page's language,
lazily (a `<picture>`, upright below 48rem by its `<source media>`), and its
Play button, `hidden` until `site.js` shows it: a large disc in the accent's
colour with "Play the film" beside it, in the middle of the picture's foot,
which is darkened under it so that it reads over every still. The first press fetches
`film-player.js`, which fetches the film's words, then its script, and plays
the film in the shadow root of an element it puts into the box, with the
film's sheet as a `<link>` inside it: the film's class names (`.stage`,
`.chip`, `.bar` …) and the site's never meet. A page fetches only its own
language's words. The film carries the page's language and direction: its
words, its figures, dates and times are the page's language's, and on a page
right to left (Arabic, Hebrew) its words run right to left and its layout of
words is mirrored (words on the right, pictures on the left, the technical
film's line of progress filling from the right), while its drawings and the
pictures of the app are not. Its time bar (Play and Pause, Play again at the
end, a slider the arrows move by 5 seconds) speaks the page's language. One film plays at a time: Play on the other film, or
another view, stops the one that plays and removes it, with its animation
frame, listeners and observers. A film never starts by itself: it pauses
when it leaves the screen or the tab is hidden and waits for Play; with
reduced motion it plays once Play is pressed. Wide from 48rem, upright
below, and made again in the other shape, at the same moment, when the
window crosses that. Under both films, in a closed `<details>`, what each
shows, part by part (`home.film.family`, `home.film.tech`). The site plays
no sound.

## What the check refuses

`tools/check.mjs` (its rules in `tools/check/`) and, where Playwright is
installed, `tools/check-browser.mjs` hold every page to these rules; the
README lists them all. The ones a new page meets first:

- **Every visible word comes from `site/i18n/`.** The check reads the
  pseudo-language `en-XA` of every localized page, header and footer
  included, and fails on three plain letters in a row outside
  `translate="no"`, `code`, `kbd`, `samp` and `pre`. Names, units and
  data that is not a sentence (a board's name, a chip's model, a version)
  go into `nt()`; a date comes from `ctx.date`, a number from `ctx.number`.
  `alt`, `title`, `aria-label` and `placeholder` are read too, and so are
  the title, the description, the Open Graph texts and every `data-*` text a
  script shows (`data-copied`, `data-failed`, `data-demo-wait`, `data-one` …),
  where only a name of the glossary of `site/i18n/context.json` may stand
  plain. A new `data-*` attribute a script reads goes into `TEXT_DATA` or
  `DATA_NOT_TEXT` of `tools/check/common.mjs`, or the check fails.
- **Addresses.** A value after `href="` or `src="` in the `html` tag is an
  address a page may use (`/…`, `#…`, `https://…`), or the build
  fails with the page and the value.
- **Links.** Inside the site a link starts from the root (`ctx.href`), has
  no `?`, and leads to a page, and to a heading when it names one. A link to
  another host is the demo (`site.demo.url`) or an address or host on the list of `site/data/links.json`. No page links to
  a file of a release on GitHub while `release.published` is `false`.
- **Tags.** No `style` element or attribute, no `on…` attribute, no
  `form`. A `picture` with its `source` is fine; its files are hashed files
  under `/assets/`, named by width (`1440w`) with `sizes`. At most one
  picture on a page has `fetchpriority="high"`, the first screen's, inside
  the hero. No `iframe`. No `<script>` in a page module: a script is a file
  of `site/scripts/` named in `scripts`; `[data-spy]` only on a page that
  loads `spy.js`.
- **Screenshots.** A shot that is not in `shots.json`, or one without its
  `width` and `height`, fails the build.
- **Diagrams.** A Mermaid block of a document that the site cannot draw
  fails the build with the document and its line. On the built site every
  one is a drawing with its name, its frame and its text, and every
  flowchart and state diagram is laid out with no box over another, no line
  through a box and none that misses its box.
- **The Marketplace page** says how integrations and the marketplace work and
  counts neither: what is built in and what is added stand side by side
  (`.mk-part`, the same five questions), the integrations are names that lead
  to their documents (`.mk-names`), and an item's way from one home to every
  home is five steps on a line (`.mk-steps`). Its hero draws HomeSM with its
  integrations inside and the marketplace beside it (`.mk-map`).
- **The comparison page** compares what is built in, never with a name: a
  typical proprietary and a typical open-source system, "proprietary
  systems" and "other open-source systems" in every language. It calls
  neither of them leading, popular or widely used: those words would point
  at one. It counts no wins and gives no score; where a mark could be read
  two ways, the other system has the better one, and a row where another is
  ahead says so by its mark. Marks are the shapes `.cp-yes`, `.cp-part`,
  `.cp-no` and `.cp-test`, which differ without their colours, each with
  its name for a screen reader. HomeSM's column is a raised panel, the
  table's own `::before`, so the cells of the column share one ground.
  Below 64rem each row is a block of its own whose cells say whose they
  are: side by side under the row's name, and from 48rem down below each
  other.
- **Words.** The marketplace page never says "verified" or "signed". A
  paragraph that gives the price of Remote Link gives EUR 2.99 a month or
  EUR 24.99 a year, in euros.
- **Money.** No sum of money (a currency sign, word or code next to a
  number: `$5`, `5 $`, `USD 5`, `2,99 €`, `2,99 zł`, `29 kr`, `5 euros`,
  `3 000 円`) in what a visitor reads, outside code, on any page but
  `/remote-link/`. A page speaks of hardware in memory
  and in things people own.
- **Weight.** Every page of the site's own (not the documents and not the
  release notes), as the host sends it, compressed with gzip: its HTML at
  most 36 kB (43 kB in a language other than English, whose sentences are
  longer), the style sheets it loads at most 20 kB together, the scripts
  it loads at most 8 kB together, and at most one drawing script
  (`house.js`) of at most 16 kB, each script fetched as it comes near
  at most 12 kB, but a drawing (`many-homes.js`) at most 16 kB; each picture it loads at once at most
  150 kB as a file. A film block (`data-film`) is counted apart from the
  page: its own HTML at most 3 kB, and what a Play fetches: the family film's
  script with the player at most 52 kB, the technical film's 23 kB, the
  script of a film's words in the page's language 4.5 kB (the family film)
  or 9.5 kB (the technical one), each film's sheet 10 kB, each of its pictures 180 kB as a file, each still
  150 kB. A picture has `loading="lazy"`, as `shot()` writes
  it, but for the one of the first screen (`priority`), whose files all
  count; a picture any other element names (an SVG `<image>`, a poster)
  loads at once. The list of languages is written once on a page,
  and the check builds the site aside with every language of
  `locales.json` live to show that the first page still keeps to its weight.
- **The style sheets.** A page loads the shared sheet and, when it has one,
  its own (`body.page-<name>`), and nothing else, and a sheet loads no
  picture. No `left` or `right` in a property or a value; no shorthand of
  four sides whose end and start differ (`margin: 0 2rem 0 0`), no
  `border-radius` unlike on a side; a move along the line (`translateX`,
  `translate: 2px 0`) and a gradient's place, which have no logical form,
  are mirrored with a `:dir(rtl)` rule that names the same class. Nothing
  moves for ever (`infinite`) but the wall panel's clock.
- **Used.** Every icon of `icon.mjs` is drawn and every text of
  `common.json` read in one of the states the check builds; one no page uses
  is removed.
- **In a browser.** No page wider than a 360 px window, the header's links
  clear of the name and the tools from 900 px up, the scales of the memory
  bar and the comparison starting at the line's start, and every link that
  stands alone 44 px high where a finger touches.

## The documents' diagrams

A block of Mermaid text in HomeSM's documents (```` ```mermaid ````) is
drawn when the site is built, as an SVG in the page, by the site's own code
in `tools/lib/diagrams/`: no Mermaid, no other package and no script in the
browser. It reads the three kinds the documents write, in the syntax they
use:

| Kind | What it reads |
|---|---|
| `flowchart TB`, `TD` or `LR` (or `graph`) | boxes `id`, `id["text"]` or `id[text]`, and the shapes `( )`, `([ ])`, `[( )]`, `(( ))` and `{ }`; links `-->`, `---`, `-.->`, `-.-`, `==>`, `===` and `<-->`, with a label in `\|text\|` after one; chains `a --> b --> c`; groups `subgraph id["title"]` to `end`, a box belonging to the group whose lines name it; `%%` comments |
| `stateDiagram-v2` | states, `[*]` as the start and as the end, transitions `a --> b : text`, `state "text" as a`, `a : text`, `direction LR` |
| `sequenceDiagram` | `participant a as Text`, or a participant named first in a message; the messages `->>`, `-->>`, `->`, `-->`, `-x`, `--x`, `-)` and `--)`, one to itself drawn as a loop; notes `right of`, `left of`, `over a` and `over a,b`; the blocks `alt` with `else`, `opt`, `loop`, `par` with `and`, `critical` with `option`, `break` and `rect` |

Anything else (another kind of diagram, classes and styles, clicks,
activations, `autonumber`, a group inside a group or a link to a group,
another shape or link, HTML or an entity in a label) fails the build with
the document and its line, so a new kind of diagram is noticed and never
drawn wrong. `<br>` breaks a label's line. The release notes hold no
diagram, as they hold no picture.

A flowchart or a state diagram is laid out in layers along its direction
(`layered.mjs`): each box two ranks after the furthest box that links to
it, so that every link has a rank between its ends for its label, and a
link that closes a cycle turned for the ranks but drawn as written; the
order within each rank from a few sweeps that sort it by the mean place of
the neighbours, a group's boxes kept together and the order with fewest
crossings kept (a line through a frame counts as four); the places across
from a solver that pulls every box towards its neighbours, a group's frame
moving as one block. A link is drawn in straight pieces that turn at right
angles in the gap between two ranks, on a track of its own where it would
lie on another; lines that leave one place of a box or reach one place
share a track, and a line that would turn by less than 32 units runs
straight where the room allows. Where links of one side of a box both
arrive and leave, each meets the box at a place of its own. A sequence
diagram (`sequence.mjs`) sets its participants' lines as far apart as their
messages, loops and notes need, and draws their boxes again at the bottom
when it is tall. The width of a line of words is estimated from a table of
the widths of the documents' face (`text.mjs`), as the build has no
browser; words are broken between words, an address also after a dot, a
slash or a hyphen, and a word is never cut between two letters.

Every diagram is laid out for the documents' text column, 600 units wide
(the column is 584 px at its widest), and never scrolls. A flowchart or a
state diagram is laid out in its own direction with the words of its boxes
and labels in lines of at most 28 characters, then 24, 20 and 18, the first
that fits; a flowchart start to end that still does not fit is laid out top
to bottom the same way. A link's label stands in the rank between its ends
that holds the fewest labels. A sequence diagram breaks its participants'
names into lines of 16 characters, fewer where the boxes side by side would
not fit, down to a word a line; it sets its lines no further apart than the
600 units allow, and breaks a message's words to the room between its two
lines (28 characters at most). Its words stand on a ground of the frame's
surface, so where even 18 characters do not fit between the two lines, they
reach over the lines beside them. A message to oneself loops to the side of
its line with more room.

What a document shows:

```html
<figure class="diagram" dir="ltr">
<div class="diagram-frame"><svg class="dg dg-flowchart" viewBox="…" width="576" height="898" role="img" aria-label="Core and modules: a diagram of 12 parts">…</svg></div>
<details class="diagram-text">
<summary>The diagram as text</summary>
<pre tabindex="0"><code class="language-mermaid">flowchart TB …</code></pre>
</details>
</figure>
```

The drawing is named by the heading above it and how many parts, states or
steps it has; its Mermaid text stands under it, for a screen reader and for
copying. It is written left to right on every page. It is drawn at its own
size where the text is as wide, and smaller where it is narrower, down to
the width of a phone: it never scrolls, and nothing in the style sheets may
give a diagram, its frame or its drawing an overflow or a least width (the
check proves it). Its parts carry classes and no
colour, and `docs.css` draws them from the tokens, so a diagram follows the
theme: boxes (`.dg-box`) on `--surface-2` with the border of a control and
the radius of the site's small boxes (`--radius-2`); lines and their heads
(`.dg-line`, `.dg-head`, `.dg-open`, `.dg-cross`) thin and in `--ink-3`,
dashed for a dotted link (`.dg-dotted`), heavier for a thick one
(`.dg-thick`); a link's label (`.dg-label`) in monospace on a small ground
of the frame's surface (`.dg-ground`); a group (`.dg-frame`, `.dg-title`) on
a quiet ground with its title in monospace at its top; the start and the
end of a state diagram as a dot and a ring (`.dg-dot`, `.dg-ring`); a
sequence diagram's lifelines dashed (`.dg-life`), its notes and the tab of
a block (`.dg-note`, `.dg-tab`, `.dg-kind`) on `--sunken`, a block's frame
and the line before an `else` (`.dg-block`, `.dg-divide`), a `rect` as a
band (`.dg-band`). The sizes of the text in `docs.css` are those `text.mjs`
lays out with; a change to one is a change to both.

## Tokens

`site/assets/css/tokens.css` holds the colours of the requirements, each
written `light-dark(<light>, <dark>)`, with `color-scheme: light dark` on
`:root`; `data-theme="light"` or `"dark"` on `<html>` sets the scheme when
the visitor chose one. `--glow` and `--warm` are never text. The check
proves that every text token keeps 4.5 to 1 on `--bg`, `--surface`,
`--surface-2` and `--sunken`; a new text token goes into `TEXT_TOKENS` of
`tools/check/css.mjs`.

| Token | Use |
|---|---|
| `--bg`, `--surface`, `--surface-2`, `--sunken` | the page; cards and frames; what is raised above them (a chosen tab, a menu); wells, code and bands (in dark a step lighter than the page, #0c1411, so a band reads as a panel); the footer is on `--surface` in light and on `--bg` in dark |
| `--ink`, `--ink-2`, `--ink-3` | text, secondary text, captions |
| `--line`, `--line-strong` | hairlines; borders of controls |
| `--brand` | the logo |
| `--accent`, `--accent-ink`, `--accent-text` | buttons, links and live marks; text on the accent; accent-coloured text |
| `--glow`, `--warm` | signals and gradients; "on" and sparks |
| `--warm-text`, `--info-text` | the text of the Coming soon and Preview chips |
| `--glass` | the translucent header |
| `--glow-soft`, `--glow-faint` | the light around a living thing: the hover ring of a button, the hero's glow, a dark frame's halo |
| `--accent-line` | a border that leans to the accent (a linked card on hover) |
| `--highlight` | the hairline of light at the top of a primary button |
| `--shadow-1`, `--shadow-2`, `--shadow-3` | resting, raised and floating: a soft shadow in light; a hairline of light and a faint glow in dark |
| `--ring-width`, `--ring-offset` | focus: a 2 px accent outline 3 px off every control (`:focus-visible`) |

Beside them: the fonts (`--font-sans`, `--font-mono`, the system's own, no
font file; the last three of each stack write Thai, which has type sizes of
its own under `:root:lang(th)`), the type scale (`--fs-display` with `--fw-display`,
`--tracking-display` and `--lh-display`; `--fs-headline` with
`--fw-headline`, `--tracking-headline` and `--lh-headline`; `--fs-card`,
`--fs-lead` with `--lh-lead`, `--fs-text` with `--lh-text`, `--fs-small`,
`--fs-mono-small`, `--fs-eyebrow` with `--tracking-eyebrow`, `--fs-figure`,
and `--measure`, the longest line of long text, 46rem), space (`--space-1`
to `--space-8`, `--content`, `--gutter`, `--section-gap`,
`--header-height`), radii (`--radius-1` 8 px, `--radius-2` 12 px,
`--radius-3` 16 px, `--radius-4` 24 px, `--radius-card` 24 px,
`--radius-phone` 44 px, `--radius-pill`) and motion (`--ease`, the curve
`cubic-bezier(.16,1,.3,1)`, and `--duration-1` to `--duration-3`, 200, 400
and 600 ms).

## Motion

Quiet and short, with `--ease`. Pages cross-fade (`@view-transition`, 200
ms). Each part of a section rises 24 px into place over the first 30 % of
its entry into the view, only where `animation-timeline: view()` is
supported; a tilted frame flattens a little on hover; the sheet of the menu
slides from the top. Nothing moves on its own for long but the first
page's house (`house.js`), which tells an evening at home again and again
behind the headline while the hero is in view, with a button in the hero's
corner that pauses it, and the animation of many homes (`many-homes.js`),
which runs only while its stage is in view, with its own button. The
two play for every visitor, also when motion is reduced; each has its
button to pause it. The hero's signal pulses (the still drawing where
the house is not drawn) run three rounds (about half a minute) and rest, and the memory
bar's shimmer crosses it once when it comes into view (`site.js` marks it
`data-seen`). The two cards of the
fastest way to start turn every 8 seconds while they are in the middle of
the window: a line fills under the chosen tab, and the next one is chosen
when it is full. It waits while the pointer or the focus is on the cards;
the button beside the tabs (`.start-motion`, 44 px) pauses it, and so does
choosing a tab. The row of machines (`.boards-rail`) is one line that
scrolls, by a swipe too, and moves on a card every 3 seconds; it waits the same
way, and its button or a swipe pauses it. A row that scrolls sideways (the tabs' track, a command, a
page's links to its parts) fades at the end
that has more, tied to its own scrolling (`scroll(self inline)`), where the
browser can. With `prefers-reduced-motion: reduce` nothing moves, nothing
is hidden and every frame lies flat.

## The style sheets

`site/assets/css/` holds the parts of the shared style sheet, which every
page loads. The build joins them in this order into
`/assets/site.<hash>.css`:

1. `tokens.css`
2. `base.css`: the elements, focus, the cross-fade of pages
3. `layout.css`: the width and grids, the header and its menus, the list of
   languages, the footer
4. `components.css`: the components above
5. `art.css`: the drawings of `site/components/art/`, and the stroke of every
   icon and drawing
6. `docs.css`: long text and the documents

Each file `site/assets/css/pages/<name>.css` is a page's own sheet,
published as `/assets/<name>.<hash>.css` and loaded, after the shared one,
only by the pages whose body class holds `page-<name>`: a page module sets
`bodyClass: 'page-<namespace>'`, a page kept as HTML is `page-<its file
name>`. A page with no sheet of its own loads the shared one alone, and
`/signed-in/` loads the shared one from its own folder. A file in `css/`
that is neither a part nor a page's sheet fails the build, and so does a
page's sheet that no page loads, and an `@import` or a `url()` in any of
them: a sheet loads nothing. A published sheet has no comments and no white
space beyond what CSS needs (`compactStyles` in `tools/lib/assets.mjs`); the
parts keep theirs. What a page loads weighs at most 20 kB compressed; the
shared sheet takes about 10.5 kB of it, so a page's own sheet stays small,
and a style that more than one page needs goes into a shared part. Only
logical properties are used (`margin-inline`, `padding-block`,
`inset-inline-start`, `text-align: start`), so a right-to-left page
mirrors by itself; a gradient's place, which has no logical form, is
mirrored with `:dir(rtl)`, and an icon that points along the line has the
class `.icon-directional` and is mirrored there. Headlines and paragraphs
set only the style of their wrapping (`text-wrap-style`), so a
`white-space: nowrap` that a page sets on them or around them holds.
