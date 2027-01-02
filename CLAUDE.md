# CLAUDE.md

The static site of HomeSM (`home-sm.com`). Read `README.md` first; the rules for
what a page may say are in `docs/content.md`, the design in `docs/design.md`.

## Check

`sh tools/check.sh` must pass before a change is done. While working,
`npm run check:texts` (a moment, no build) checks the translations alone.

## Languages: every text change is a change in every language

The site is written in English and translated into every other language of
`site/i18n/locales.json`. The translations are part of the
site: **a change to a text of English is not done until all of them say
the same, and the check fails until they do.** Details: `docs/languages.md`
("Keeping languages in line").

The texts are `site/i18n/en/*.json` (namespaces: `about`, `common`, `compare`,
`demo`, `download`, `facts`, `features`, `home`, `marketplace`), and `site/i18n/<tag>/`
holds the same files, keys and structure in each language. `site/i18n/<tag>.lock.json`
records the English each translation was made from.

When you add, remove or edit a text in `site/i18n/en/`, or a page needs a new
text:

1. Never write a sentence into a page: every text a visitor reads, and every
   `alt`, `aria-label`, title and description, is a key of `site/i18n/en/`
   (`t('home.hero.title')`). Figures, names and addresses are blanks filled from
   `site/data/`, not part of a text.
2. Change English first. Add a note for a new text that needs one to
   `site/i18n/context.json` (what fills each blank, where a link leads, which
   words stay in English).
3. `node tools/i18n-sync.mjs status` says what each language lacks or has stale;
   `node tools/i18n-sync.mjs todo <tag>` lists the texts to translate, with
   their English.
4. Bring **every** language in line, in the same change: a new text gets a
   translation in each; an edited text is translated again (read the new
   English, do not patch the old translation); a removed text is removed from
   each. Keep every `{blank}` and `[marked link](name)`, give each plural text
   the forms of the language (`Intl.PluralRules`: Polish `_one _few _many _other`,
   Arabic all six, Japanese only `_other`), keep a list as long as English's,
   and never translate the names in the glossary of `context.json` (HomeSM,
   Remote Link, SMHUB, Zigbee, ...). The languages are many: translate them in
   parallel (one subagent for each language, brief and rules as in
   `docs/languages.md`), then read the result.
5. `node tools/i18n-sync.mjs verify <tag>` checks one language's structure; when
   a language is in line with the English as it is now,
   `node tools/i18n-sync.mjs stamp <tag>` (or `all`) records it in its lock.
   Stamp only what you have translated: it is the statement that the language
   says what English says.
6. `npm run check:texts`, then the full check.

Do not: copy English into a language to silence the check; stamp a language you
did not bring in line; add a language to `locales.json` without its folder and
lock; edit the lock files by hand; leave a language to a later change.
A change that touches no text of English needs nothing here.
