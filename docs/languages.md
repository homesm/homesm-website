# Languages

English is the source. Every other language is a folder of the same files
with the same keys, and a page exists in a language only when its texts are
complete.

## The list

`site/i18n/locales.json` lists every language, English first, then the
others in the order of their tags (the language menu has an order of its
own, "The list of languages" below):

```json
{ "tag": "de", "name": "Deutsch", "dir": "ltr", "status": "planned" }
```

| Field | What it is |
|---|---|
| `tag` | the language's tag (BCP 47): `de`, `zh-Hans`. The pages are under its lower-case form: `/de/`, `/zh-hans/features/` |
| `name` | the language's name in itself |
| `english` | the language's name in English: the language menu shows it small under `name` when the two differ |
| `dir` | `ltr`, or `rtl` for Arabic and Hebrew |
| `status` | `live`: built and in the menu; `draft`: built only with `HOMESM_WEBSITE_DRAFTS=1` (or `--drafts`) and linked from nowhere; `planned`: not built |
| `intl` | optional: the tag `Intl` writes the language's numbers, dates and lists in, when it is not `tag`. The site's English is British English, `en-GB`: "9 November 2026", "a, b and c" |

English, `en`, is first and live, at the root of the site. The pages kept
as HTML, the documents and the release notes are English only; a link to
one from another language leads to the English page.

## The texts

`site/i18n/<tag>/<namespace>.json` holds a language's texts: `common.json`
for the header, footer and components, `facts.json` for the facts' own
words, and one file for each page. A key is the namespace and the path in
the file, with dots: `t('home.hero.title')` is `hero.title` in `home.json`.

```json
{
  "hero": {
    "title": "A whole smart home in about {memory}",
    "more": "How to install it is in the [install guide](install).",
    "items_one": "{count} item",
    "items_other": "{count} items"
  }
}
```

- A **blank** is a name in braces, `{count}`, filled from `vars`; a number
  is written as the language writes it. A blank that the page does not fill
  fails the build. A figure is never written into a text: it is a blank the
  page fills from `site/data/` (`{memory}`, `{port}`, `{year}`).
- A **marked link** is `[text](name)`; the page gives the address of each
  name: `t.html('home.hero.more', { links: { install: ctx.href('/install/') } })`
  returns markup. An address is `/…`, `#…` or `https://…`;
  anything else fails the build. `t()` refuses a text that holds a marked
  link.
- **Markup in a blank**: `t.html(key, { parts, links, vars, count })` is the
  one way a page puts markup into a text. The text is cut at its blanks and
  its marked links; each piece of text is escaped; a blank named in `parts`
  gets that part (a name in `nt()`, code, a chip, a footnote mark; a plain
  string is escaped, never put in as it is), a blank named in `vars` its
  value as text. Nothing is filled in and searched for again, so no
  character of a translation, digits included, can be taken for a part.
  `t.rich(key, { links, vars })` is `t.html` without parts.
- **Plural forms** are sibling keys, as i18next writes them: `items_one`,
  `items_other`, and in a language that has them `items_zero`, `items_two`,
  `items_few`, `items_many` (the categories of `Intl.PluralRules`). Weblate
  and Crowdin offer each language its own forms in this shape.
  `t.n('home.hero.items', 3)` picks the form of the count's category, else
  `items_other`, and `{count}` is the number; `t.html` does the same with
  `count`. `_other` is always there; English has `_one` and `_other`.
- **Whole sentences**: a text is a whole sentence or a whole label, never a
  piece that code joins to another ("From away:" and the line after it are
  one text). Two texts are never joined with a space in code: a language
  such as Japanese writes no space between sentences.
- **A list** is an array of strings, such as the steps of a platform in
  `facts.json`; `t.list('facts.platforms.smhub.steps', vars)` returns the
  strings, each filled and refused as `t()` fills and refuses one, and in a
  pseudo-language each accented. A key that is missing fails as with `t()`,
  and so does one that holds no list.
- A product or brand name, code or a unit that is never translated is
  written in the page with `nt()`, not in a text.

The check compares every language of `locales.json` with English, whatever
its status and whatever state `site.json` is in (`tools/check/languages.mjs`;
`npm run check:texts` runs only this):

- every folder of `site/i18n` is a language of `locales.json`, and every
  language of `locales.json` but English has its folder: a language is never
  listed without its translation;
- every language is **in line with English as it is now** (the lock, below):
  a text edited in English since it was translated fails;
- the same keys: a key the language does not have fails, and so does a key
  that English does not have;
- in each text the same blanks and the same names of marked links, in any
  order (a form of a plural text but `_other` may leave out `{count}`:
  "one room");
- every plural form of the language's `Intl.PluralRules` categories in a
  live language (Polish `_one`, `_few`, `_many`, `_other`), and no form the
  language does not have (`_two` in German);
- a list as long as English's, item by item the same.

The build fails on a key that a live page reads and the language does not
have, and names the key, the language and the page. A draft language takes a
missing text from English, and the build prints how many it took on each
page.

## Notes for translators

`site/i18n/context.json` holds a short note for each text that needs one,
keyed by the text's full key (`home.footprint.lead`, or a plural text's key
without its `_one`, `_other`): what fills each blank, where a marked link
leads, which words are the app's own labels, and what a very short word is
for. A translation tool takes the
notes as the descriptions of the strings. It is not a language, and the build
does not read it; the check fails on a note whose key English does not have,
so a note goes with its text. Its `about` holds the two rules for every
text: keep each blank and each marked link, and never translate a name of
the `glossary`.

A label of the app (a menu, a button, a view) is the app's own word in the
page's language, so that a visitor finds on the screen what the page names; in
a language the app does not speak it stays in English. The same holds for the
names in the demo's story (a room, a rule), which the demo shows in the
visitor's language. `site/data/app-words.json` lists both and their words. A page puts one
into a blank with `appWord()`; one that stands in a text of `site/i18n` is
taken from the list by the translator, in the language's quotation marks where
a longer label would be hard to read in the sentence. `node
tools/app-words.mjs <homesm checkout>` reads the words from the app again and
names the ones that changed; the check compares the list with the app's own
files beside the documents.

The `glossary` is the list of names that are never translated: HomeSM,
Remote Link, SMHUB, SLZB, SMLIGHT, Zigbee, Z-Wave, Thread, Matter, Tailscale,
Claude, MCP. A translation tool takes it as its glossary (Weblate: a glossary
component; Crowdin: a glossary, each term "not translatable"). In a page such
a name is put in with `nt()`; in the title, the description and a text a
script shows, where no element can mark it, the check accepts the names of
this list in the pseudo-language and nothing else.

## Translating with Weblate or Crowdin

The texts are i18next JSON, version 4, one file per namespace: a tool takes
`site/i18n/en/<namespace>.json` as the source and writes
`site/i18n/<tag>/<namespace>.json`.

| | Weblate | Crowdin |
|---|---|---|
| Format | "i18next JSON file v4" (nested structure), file mask `site/i18n/*/<namespace>.json`, one component per namespace | "i18next JSON", files `/site/i18n/en/*.json` to `/site/i18n/%two_letters_code%/%original_file_name%` (`%locale%` for `zh-Hans`) |
| Plural texts | the `_one`, `_other` siblings are one plural string; the tool asks each language for its own forms and writes `_few`, `_many` | the same |
| Lists | the steps of a platform (`facts.json`) are an array: each item is a string of its own | the same |
| Notes | `context.json`'s notes as the strings' explanations (an add-on or a script that sets them by key) | the notes as context, by key |
| Blanks | the check flag `placeholders:r"\{[A-Za-z0-9_]+\}"` on the components, so a translation that drops or renames `{count}` is flagged | a custom placeholder `\{[A-Za-z0-9_]+\}` |
| Marked links | the flag `md-text`, which checks `[text](name)` | QA "Markdown" |
| Glossary | a glossary component from `context.json`'s `glossary`, each term read-only | a glossary, each term not translatable |

Whatever the tool lets through, the check refuses: a dropped or renamed blank
or link, a plural form missing in a live language, a list of another length.

## Keeping languages in line

The site speaks every live language of `locales.json`, and a change to a text of English is not done until each of them says the
same. The check makes that true for adding, removing and editing alike:

| A change in `site/i18n/en/` | What fails until every language follows |
|---|---|
| a text is added | each language lacks the key (`"home.x" is missing`) |
| a text is removed | each language has a key English does not have |
| a text is edited | each language's lock holds the hash of the old English (`"home.x" was edited in English since it was translated`) |
| a blank, a marked link, a plural form or a list item changes | the structure rules above |

The **lock** is `site/i18n/<tag>.lock.json`: for each text of English, a short
hash of the English the translation was made from. `node tools/i18n-sync.mjs
stamp <tag>` writes it, and only after the language has been brought in line;
it refuses a language whose structure is wrong. Stamping is the statement
"this language says what English says now": stamp only what you translated.
Lock files are never edited by hand, and a lock whose language is not in
`locales.json` fails.

The tool, `node tools/i18n-sync.mjs` (or `npm run i18n -- <command>`):

| Command | What it does |
|---|---|
| `status [tag]` | for each language: texts, missing, edited in English, not stamped, and texts of four words or more left in English |
| `todo <tag>` | what to translate: each missing, new or edited text with its English |
| `verify <tag>` | the structure of one language only (keys, blanks, marked links, plural forms, lists), without the lock |
| `stamp <tag>|all` | records the language as in line with English as it is now |

The routine for a change of a text:

1. Change English (`site/i18n/en/`), and add a note to `context.json` for a
   text that needs one.
2. `status` and `todo <tag>` name what each language needs.
3. Translate every language in the same change. They are many, so one
   translator (a person, a translation tool, or one subagent for each language)
   takes each language: its `todo` list, the notes of `context.json`, the
   rules of "The texts" above. An edited text is translated again from the new
   English, not patched. A removed text is removed from every language.
4. `verify <tag>`, then `stamp <tag>`, for each language.
5. `npm run check:texts`, then the full check.

A language is never left to a later change, and English is never copied into a
language to silence the check (`status` counts the long texts left in English).
`CLAUDE.md` says the same to whoever works in the repository next.

## Adding a language

1. Add the language to `locales.json` (status `planned`), then to the tool
   (or copy `site/i18n/en/` to `site/i18n/<tag>/` and translate every value
   by hand). Keep the keys, the
   blanks and the names of the marked links, and give each plural text every
   form the language has (`_few`, `_many` ...). `site/i18n/context.json`
   says what each blank holds.
2. Run `node tools/i18n-sync.mjs stamp <tag>` once the language is complete,
   then `npm run check:texts`: it takes a moment and needs no build. Every
   language of `locales.json`, whatever its status (planned, draft or live),
   has its folder, in line with English as it is now, and every line of English: each key, each plural form of
   its own, and in each text the same blanks, marked links and list length.
   A missing or extra line fails, and so does a folder that is not a language
   of `locales.json`. The full check (`sh tools/check.sh`) runs the same step.
3. Set its `status` in `locales.json` to `draft` and build with `--drafts`
   to see the pages under `/<tag>/`, linked from nowhere.
4. Bring the films' words in: their texts and the language's line in
   `languages.json` in the `homesm-social` repository (`source/film/text`),
   then its fit check and its export ([design.md](design.md), "The films").
5. Look at the pages at 360 and at 1440 px. No word may break without a
   hyphen: a soft hyphen (`\u00ad`) in the text says where it may, a shorter
   wording is better. The first page has to stay within its weight.
6. When it reads well, set `status` to `live`. The language is then in the
   menu, in every page's `hreflang` and built on every build.

**Thai** writes no space between words, only between phrases, and the browser
finds the ends of the lines with a dictionary that cuts some words in two. In
a headline a word joiner (`\u2060`) holds such a word together
(`หน้า\u2060จอ`); running text goes without, so that it stays plain to
search. `tokens.css` names a font for Thai on each system, at the end of the
stacks, and gives large type taller lines, no letter spacing and a slightly
smaller size (`:root:lang(th)`).

## The pseudo-languages

`HOMESM_WEBSITE_PSEUDO=1` (or `--pseudo`, or `npm run dev`) also builds two
languages made from English, live and in the menu only then:

| Tag | What it is |
|---|---|
| `en-XA` | every letter `a` to `z`, in either case, replaced by an accented look-alike, and each text about 35 percent longer; blanks and the names of marked links stay |
| `ar-XB` | the same texts, right to left |

They show what a translation will do to a page: a sentence that is not
accented did not come from the texts, a layout that breaks under longer
words or in the mirror needs work, and a name in `translate="no"` stays as
it is. A page writes numbers, dates and names in English there:
`ctx.locale.intl` is English's (`'en-GB'`) and `ctx.locale.pseudo` is `true`. A date from
`ctx.date` and a list from `ctx.list` are accented too, and each language's
name in the list of languages is marked `translate="no"`. `tools/check.mjs` builds the
pseudo-languages on every run and fails when a visible text of an `en-XA`
page holds three plain letters `a` to `z` in a row outside `translate="no"`,
`code`, `kbd`, `samp` and `pre`; it reads the title, the description, the
Open Graph texts and the `data-*` texts a script shows (`data-copied` ...) too, where only the names of the glossary may stand plain.
`tools/check-browser.mjs` opens both in a browser: no page wider than a phone
of 360 px, the header's links clear of the name and the tools, every
figure within its column, and the scales starting at the right in `ar-XB`.

## The list of languages

A page writes the list of its languages once, however many are live: a
popover that the header's globe, the language button of the phone's sheet
and the footer's language button all open, with a link to the page in each
live language, by its own name with its name in English under it, in the
alphabetical order of the names in English. The check builds the site aside with every
language of `locales.json` live and proves that the first page still keeps
to its weight; a language that goes live adds one link to every page.

## The language a page opens in

An address with a language in it (`/de/features/`) is that language, always.
The addresses without one are the English pages, and an English page that
exists in other languages opens in the visitor's: `language.js`, a blocking
script in its head, moves on to the same page in that language, with the
query and the hash, before anything is drawn. The visitor's language is

1. the one chosen on this site, in the menu or by the offer below
   (`site.js` keeps it as `lang`); English too;
2. else the first of the browser's languages (`navigator.languages`) that
   the site has, by the page's own `hreflang` links: the same tag, or the same
   language (`de-AT` is `de`, `zh-TW` is `zh-Hans`; `no` and `nn` are `nb`,
   `iw` is `he`);
3. else English.

This happens in the browser. The host answers every visitor the same, and
nobody is told the browser's language, nor is it kept: About says so ("What
happens when you visit"). A crawler that runs scripts asks in English and
stays; `canonical` and `hreflang` say what they said, with the English page
as `x-default`.

A browser that keeps nothing (its storage is off or full) is never moved: a
choice of English would be forgotten, and the way to English would lead
back. Without JavaScript no page moves either. A page in English alone (the
install guide, HomeSM Remote Link, the documents, the release notes,
`/signed-in/`, the 404 page) does not load `language.js`.

On a page in another language than the visitor's, `site.js` shows one line in
the visitor's language (the same rule finds it: `language.js` leaves it in
`data-lang-wanted`), floating at the foot of the window so it moves nothing
on the page, from its `common.json` (`language.offer`, `language.offerLink`,
`language.dismiss`), with a link to the same page. The words of all languages
stand in one script the build makes (`offers.js`), which the page names in
`data-lang-offer` and fetches only for such a line: on every page they would
weigh more than the list of languages itself. Dismissing it is remembered as `lang-offer`; it does
not come either once a language was chosen.
