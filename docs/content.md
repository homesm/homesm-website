# What the site says, and where it comes from

Every fact a page of `home-sm.com` shows is a row of data in `site/data/`,
and every sentence about it is a text in `site/i18n/en/facts.json` or the
page's own texts. A page reads both and writes no fact of its own: no
status, no number, no address of a guide, no name of a company. To change
what the site claims, you change one field, and every page that shows the
thing changes with it.

## The rule for every data file

- A row holds what is never translated: its `id`, its `status`, numbers,
  addresses, file names and product names ("Milk-V Duo S").
- A sentence a person reads is not in the data. It is in `facts.json`
  under `<file>.<id>.<field>`: the note of the platform `smhub` is
  `platforms.smhub.note`. Every other language has the same keys in
  `site/i18n/<tag>/facts.json`.
- A number that a page shows carries `source`, a short text saying what was
  measured and on what, and `asOf`, the date of it.
- No price and no other sum of money is in the data. The site speaks of
  small and old hardware in memory and in things people own; only the
  HomeSM Remote Link page and the terms name a price.
- A fact nobody knows is `null`. A page leaves out what is `null`; it never
  fills it in. Where a page needs a field, it reads it with `field()` or
  `row()` of `site/components/parts.mjs`, and the build fails with the file,
  the row and the field when it is missing.
- A number a text says is a blank the page fills from the data (`{memory}`,
  `{port}`, `{year}`), never a figure written into the text.

The build reads `site/data/<name>.json` as `ctx.data.<name>` and the texts
of `facts.json` as the namespace `facts`. Texts may hold named blanks,
`{mb}`, which the page fills from the data, and marked links,
`[text](name)`, whose addresses the page gives.

## The statuses

Every platform, board, way in from away and every other thing a page gives a
status has one, in one row of data, and every page reads that row. A page
shows it as a small chip, the same everywhere (`chip()`, with the texts of
`common.status`):

| Status | Chip | Means |
|---|---|---|
| `available` | **Ready** while no release is public, **Available** once one is | built, runs, part of the release |
| `public` | Available, whatever the release | out in the open today, such as the marketplace's repository |
| `testing` | For testing now | there to be tried, not for everyday use yet |
| `soon` | Coming soon | built or being finished, not yet open to the public |
| `planned` | Planned | on the plan, not built |

The chip of `available` turns from Ready into Available by itself when
`release.published` in `site.json` becomes `true`. While it is `false`, the
first page (above the platforms) and Download (above the tiles) say in one
line, beside a Ready chip, that HomeSM opens to the public with its first
release and that Ready marks what is built for it (`common.release.ready`).

A page never words a thing that is not `available` as if it were. When a
thing ships, its status changes and nothing else has to. A thing that has no
row of its own in another file (the updates, the marketplace in the app,
the module kit, the AI features) has one in `status.json`.

## The files

| File | Holds | Its texts in `facts.json` |
|---|---|---|
| `platforms.json` | where HomeSM runs: one row per platform, with the platform name of its file in the release (`releasePlatform`; `null` for the SMHUB's package, which stands in every release beside the files of the list; `files` in place of both for a platform with a file for each kind of machine, each with the `name` of the kind) and `builds`, the names of every build of that platform, as HomeSM's channel file gives them (the container image by its machines), which the first page lists and links to HomeSM's releases on GitHub, the visitor's system it is marked for (`detect`), the file name, `installAnchor` (the address of its full commands: the install guide or the documents; a platform with one is a tile of Download, the others come later), the `port` it answers on and the `address` to open after installing (`http://<hub>:8090/` for the SMHUB), which its steps fill into `{address}` and the check fills as the page does | `platforms.<id>`: `name`, `note`, and for those you can install `steps` (a list, which a page reads with `t.list`, its blank `{address}`) and `different` (its blanks `{port}` and, for Windows, `{command}`) |
| `boards.json` | the machines on the hardware cards and in Download's table: maker, chip, memory and the drawing that shows it. `on` names where a row shows, `rail` (the first page's cards), `download` (Download's table) or `start` (only among the SMHUBs of "The fastest way to start", which the first page names itself); a row without it shows in both. The first page's rail keeps the file's order, but a row with `railAfter` stands right after the row it names (of two that name the same one, the later in the file comes first), so the rail can differ from Download's table, which keeps the file's order. A row with `link` has its name lead to its maker's page. The rail, in order: Laptop, Mini PC, SMHUB, Milk-V Duo S, Raspberry Pi, Luckfox Pico Ultra, PC, Single-board computer, Android phone or tablet, MacBook; its cards show the drawing, the status, the name (`short` where the card names the row more briefly: the SMHUB Nano's card says "SMHUB"), a line of `examples` where the row has them (names never translated, in the page's words around them, `home.hardware.examples`) and the processor. A row for a family of boards (Raspberry Pi, single-board computers) has no status of its own but `platform`, the row of `platforms.json` whose build it runs, and shows that row's status. Download's table shows the chip, the memory and the note of its rows (SMHUB Essentials / Premium is there, not on the rail; the Milk-V Duo S is on the rail only) | `boards.<id>`: `note` for a row of Download's table, and a `name` where the row has none |
| `architectures.json` | the name of each processor architecture as a page writes it (`x86_64` is "x86-64") | none: the names are not translated |
| `footprint.json` | the memory each program of HomeSM uses (the core, the phones program and the radio programs), `added: true` on the ones a home loads only when it turns them on, `outside: true` on the program for a way in from outside (Tailscale), which is no radio and stands apart from the sum, the figure the pages say for a home (`totalMb`, said with "under": a home with every radio program on stays below it), the measured sum of the core, the phones program and every radio program (`totalMeasuredMb`; the memory bar shows the programs of a home with Zigbee and lists the added ones apart, the first page's table has them all, Tailscale under the sum, and the footnotes say what a home with Zigbee takes, what every radio program takes and what Tailscale adds, `memoryParts` in `site/components/parts.mjs`), what a new home without devices takes (`newHomeMb`; without it the pages leave that sentence out), the test home it was measured in (`homeDevices`), the download, the size installed, the start time (again, and the very first), the time from a report to a rule's command and the processor use, with their sources; the first page's Technical table shows each program's memory rounded and as measured (`measuredMb`), the size installed and the download | `footprint.<program>.label`, and the footnotes in `footnotes` |
| `remote-access.json` | the ways to reach a home from away; `line: true` for one the first page shows as a line under the cards (your own VPN); Tailscale's `memory`, with its source | `remote-access.<id>`: `title`, `what`, `how` |
| `networks.json` | the networks HomeSM speaks, whether it runs several of one kind and their limits, whether it needs a radio (`radio`, the list "What a radio needs" on Download), and how far each is (`stage`: `production`, `candidate` or `dev`; the core's own is in `product.json`) | `networks.<id>`: `name`, `gets`, `needs`, and `several` where it runs several; the stages' names are `common.stage` |
| `status.json` | the status of each thing that is not a platform, a board, a way in or a network: the MCP server and the AI features, linked homes, the updates, the post-quantum security measures (worded as the handover for marketing of wave 41 allows, each claim with its limit), the marketplace in the app and its public repository, the module kit, community modules; each row with `about` and `source`. `testing` ("For testing now") is what the MCP server and HomeSM Remote Link have: there to be tried, not for everyday use | none: the pages' own texts name them |
| `integrations.json` | one row per module built into HomeSM, with its category, its document and whether the site shows it | `integrations.<id>.summary`; the Marketplace page groups them by kind, without a maker's name (`KINDS` in `site/pages/marketplace.mjs`) |
| `catalogue.json` | the last copy of the marketplace's catalogue | the kinds and labels in `catalogue`; an item of a kind without a name there is left out |
| `release.json` | the last copy of the release | none |
| `shots.json` | the screenshots: each `id` with its `kind` (`desktop`, `phone`, `tablet`), its `width` and `height` in pixels and its files, light and dark, by density; a page names a shot by its id, and the build fails on an id that is not here or a shot without its width and height | none; the page gives each picture its text alternative |
| `demo.json` | the demo's numbers as the live demo page gives them: its homes, their rooms and devices, with their `source` and `asOf` | none; the page's own texts in `demo.json` of `site/i18n` name them |
| `app-words.json` | the labels of the app that the site quotes (`keys`, each with the key of its text in the app), the names of the demo's story that the demo page's tasks give (`names`), and the word for each in every language the app speaks beside English (`words`), written by `tools/app-words.mjs`; [languages.md](languages.md) says how a text takes one | none; a page puts one in with `appWord()` |
| `product.json` | limits of HomeSM that the Features page and the first page's Technical view name (the homes in one installation, the links to other homes a home holds) the number of languages the app itself speaks more than (`appLanguagesOver`), and the core's `stage`, each with its `sources` entry | none; the page's own texts in `features.json` of `site/i18n` name them |
| `editors.json` | what each editor offers, counted in the source (the home screen's kinds of card, the rule editor's kinds, the plan's furniture), with what was counted and where; `plus` shows a figure with "+" after it (`common.figure.plus`), as the home screen's is, since chat and More options add to it | none; the first page's texts |
| `engineering.json` | the figures of "Runs itself" (tests, contracts, API paths, crates) and the MCP server: its endpoint, transport and tools, and the tools the first page's example conversation shows (`mcp.example`, each one of the contract's tools) | none; the first page's texts |
| `compare.json` | the comparison page: for each row HomeSM's mark (`ours`), that of the proprietary system (`closed`) and that of the open-source one (`open`), each `yes`, `part` or `no`; its groups in their order, the rows of the short version (`highlights`; one that stands for several `rows` has a name of its own, `short.<id>`, and the mark they share, "partly" where they differ), the figures a cell names (`figures`) and the day both others were read (`asOf`). A row with a `status` (`status/plan`: the file and the row) shows HomeSM's mark only once that thing is available; while it is for testing the page says so, and with any other status the build fails | none; the page's own texts in `compare.json` of `site/i18n`, `rows.<id>`: `what`, and beside each mark `ours`, `closed`, `open` where there is something to say |
| `links.json` | every address on another site that a page may link to: an `https://` address allows that address, a host name every address on that host, and an address that ends with `/*` every address under it (HomeSM's releases on GitHub, whose files change with each release) | none |
| `site.json` | the switches: whether a release is public, the demo (open or not, its address, whether it asks for a password), the source, the search engines; and `company`: the name, postal address and country of the company that provides HomeSM Remote Link, which About gives in the texts on privacy and terms; and `association`: the name and the web address of the non-profit association being set up, which About alone names; and `social`: HomeSM's own places on other sites, in the order of the footer, each with its name, its icon of `icon.mjs` and its address (also in `links.json`) | none |

`detect` in `platforms.json` names the visitor's system with the words
`site.js` uses: `windows`, `macos`, `linux`, `android` or `ios`, or `null`
for a platform that is no visitor's system. A page writes it into
`data-platform` as it is, and `site.js` marks the platform "Your system".

An integration with `public: false` is left off the site. Its `reason`
says why, for the people who keep the site; no page shows it.

## Simple and Technical on the first page

The first page says each section twice, and the hero's switch chooses
(`byDepth`, requirements 4.1). Simple, the default and the version without
scripts, is for someone who has never set up a smart home: life at home and
things as people know them (lights, heating, blinds, locks, the phone, a
tablet on the wall), no figure, no name of a processor, a program or a
protocol, no hood. Technical gives the data as it is: the boards with their
chips, the memory of each program as measured, the platforms with their
processor and build, the networks with their limits and their stage,
what the AI features do, the ways in with how they work. A Simple
sentence claims nothing the data does not hold, and a thing that is not
released keeps its chip in both.

## How a number gets its footnote

A figure on a page, such as the memory of the core, is a number from the
data with a mark. The mark leads to the footnote, a text of
`facts.footnotes` or of the page, which says what was measured, on what, in
what home, and when. The
footnote's facts come from the same rows: `footprint.json` names the
machine in `measuredOn`, the version in `version` and the date in `asOf`,
and each figure's `sources` entry names the fields it covers.

A new measurement changes the number, its `source` and its `asOf`
together. An estimate is said to be one in its source and its footnote.

## Where the catalogue and the release come from

- **The catalogue.** At build time the site reads
  `https://raw.githubusercontent.com/homesm/homesm-marketplace/published/catalogue.json`,
  the list every home reads: one entry per item with its label and its
  manifest, which holds the item's name, summary, kind, version and languages.
  When it cannot be read, the build uses `site/data/catalogue.json` and says
  so. That copy is made the way the marketplace repository publishes its
  catalogue, with `node tools/build-site.mjs` in that repository. What GitHub
  sends is read as a stranger's: no redirect is followed and no more than 4 MB
  is read; an item of a kind the site has no name for
  (`facts.catalogue.kinds`), or with a value of the wrong type or longer than
  the page can hold, is left out, and the build says which and why.
  `HOMESM_CATALOGUE` names another address or a file.
- **The release.** At build time the site reads the list of stable releases
  `https://raw.githubusercontent.com/homesm/homesm/updates/stable.json`, plain
  JSON, the one every home reads, and takes the version, the date, the address
  of the release's page on GitHub, which "Release notes" leads to, and each
  file's platform, address, size and checksum (SHA-512). When
  it cannot be read, the build uses `site/data/release.json`, which has the
  document's shape and each file's `name`. A file whose `url` is `null` is
  built and not yet published: a page shows its name and size and has nothing
  to download. While `release.published` in `site.json` is `false` no page
  shows a download link; once a release is public its files link to HomeSM's
  releases on GitHub, which `links.json` lists. A file whose address is not
  under `https://github.com/homesm/homesm/releases/download/` is left out with
  a warning, and a release whose version is not a version (`0.1.0`,
  `0.2.0-beta.1`) is not used: the build takes the copy. `HOMESM_RELEASE`
  names another address or a file.
