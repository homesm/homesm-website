// What the pages say: the service's names, what is claimed, and money.

import { join } from 'node:path';
import { root } from '../build.mjs';
import { namesProblems, fail, step, tagsOf, textsOf, blocksOf, isPageOf, readJsonFile, RULES, testPage, testSite, proves, under } from './common.mjs';
import { RELEASE_FILES } from '../lib/release-index.mjs';

// The price of Remote Link, as its page gives it.
export const PRICES = { month: '2.99', year: '24.99' };
// A sum of money (requirements section 9, Money): a currency sign or code
// next to a number, either side. Only the page of MONEY_PAGES names one; the
// documents under /docs/ and the release notes under /releases/ are left as
// they are written.
export const MONEY_PAGES = ['/remote-link/'];
// The currencies of the countries where the languages of locales.json are
// spoken, and a few more, by their ISO 4217 codes.
export const CURRENCY_CODES = [
  ...['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'NZD', 'INR', 'ZAR', 'SGD', 'HKD', 'TWD', 'CNY', 'JPY', 'KRW'],
  ...['UAH', 'PLN', 'CZK', 'HUF', 'RON', 'MDL', 'BGN', 'HRK', 'RSD', 'BAM', 'MKD', 'ALL', 'SEK', 'NOK', 'DKK', 'ISK', 'TRY', 'ILS', 'RUB', 'BYN'],
  ...['MXN', 'ARS', 'CLP', 'COP', 'PEN', 'UYU', 'BOB', 'PYG', 'VES', 'GTQ', 'CRC', 'DOP', 'HNL', 'NIO', 'PAB', 'CUP', 'BRL', 'AOA', 'MZN', 'CVE', 'SRD', 'AWG', 'ANG', 'XOF', 'XAF'],
  ...['SAR', 'AED', 'QAR', 'KWD', 'BHD', 'OMR', 'JOD', 'IQD', 'LBP', 'SYP', 'YER', 'EGP', 'LYD', 'SDG', 'MAD', 'DZD', 'TND'],
];
// The signs and short forms of those currencies as Intl writes them in each
// language of locales.json (zł, Kč, kr, Ft, lei, ₴, ¥, 元, د.م.), but those of
// one letter (R, Q, L), which a figure such as Q3 or L2 would be taken for;
// and the words a translation may write beside a number.
const LANGUAGES = readJsonFile(join(root, 'site', 'i18n', 'locales.json')).map((locale) => locale.tag);
const intlSign = (tag, currency, currencyDisplay) => new Intl.NumberFormat(tag, { style: 'currency', currency, currencyDisplay }).formatToParts(1).find((part) => part.type === 'currency').value;
export const CURRENCY_SIGNS = [
  ...new Set([
    ...LANGUAGES.flatMap((tag) => CURRENCY_CODES.flatMap((currency) => [intlSign(tag, currency, 'symbol'), intlSign(tag, currency, 'narrowSymbol')])),
    ...['$', '€', '£', '¥', '円', '₽', '₴', '₹', '₩', '₺', '₪', '₫', '฿', 'zł', 'Kč', 'kr', 'Ft', 'lei', 'руб', 'грн'],
    ...['euros', 'Euros', 'EUROS', 'dollars', 'Dollars', 'DOLLARS', 'francs', 'Francs', 'FRANCS'],
  ]),
].filter((sign) => !CURRENCY_CODES.includes(sign) && !/^[\p{Script=Latin}\p{Script=Cyrillic}]\.?$/u.test(sign));
// A sign as a pattern: a space in it is any space (F CFA).
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s/g, '\\s');
// A sign with a letter in it stands apart from other letters (kr, not
// "kraft"), but in the languages written without spaces (3000円です), where
// it is not followed by katakana (5レイヤー is five layers); a code is written
// in capitals.
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
export const CURRENCY = `(?:${[...CURRENCY_SIGNS]
  .sort((a, b) => b.length - a.length)
  .map((sign) => (CJK.test(sign) ? `${escapeRe(sign)}(?![\\p{Script=Katakana}\\u30fc])` : /\p{L}/u.test(sign) ? `(?<!\\p{L})${escapeRe(sign)}(?!\\p{L})` : escapeRe(sign)))
  .join('|')}|(?<![A-Za-z])(?:${CURRENCY_CODES.join('|')})(?![A-Za-z]))`;
// An amount in any language's digits, with its separators.
export const AMOUNT = String.raw`\p{Nd}+(?:[.,'  ٫٬ ]\p{Nd}+)*`;
export const MONEY = new RegExp(`${CURRENCY}\\s?${AMOUNT}|${AMOUNT}\\s?${CURRENCY}`, 'gu');
// The same with the currency and the amount captured: (currency)(amount) or
// (amount)(currency).
const PRICE = new RegExp(`(${CURRENCY})\\s?(${AMOUNT})|(${AMOUNT})\\s?(${CURRENCY})`, 'gu');
const isEuro = (currency) => ['EUR', '€', 'euros', 'Euros', 'EUROS'].includes(currency);

// No page names Home Assistant, in its text, an attribute or an address,
// the documents under /docs/ and the release notes included: the site
// speaks of HomeSM on its own terms. A protocol's own identifier in code
// (the MQTT discovery prefix `homeassistant/`, a maker's API path) is not a
// mention: changing it would make the instructions wrong.
export const OTHER_SYSTEM = /home[\s_-]?assistant/i;

// What the pages claim: no link to a file of a release while no release is
// public; no "verified" or "signed" on the marketplace page; Remote Link at
// its one price; no page names Home Assistant.
export const truthProblems = (site, rules = RULES) => {
  const found = [];
  for (const [url, html] of site.pages) {
    const other = OTHER_SYSTEM.exec(html.replace(/<(pre|code)\b[\s\S]*?<\/\1\s*>/gi, ' '));
    if (other) found.push(`${url} names "${other[0]}": no page names another home automation system`);
    if (!rules.published) {
      for (const tag of tagsOf(html)) {
        const href = tag.name === 'a' || tag.name === 'link' ? (tag.attrs.href ?? '') : '';
        if (under(href, RELEASE_FILES)) found.push(`${url} links to ${href} while site.json's release.published is false`);
      }
    }
    if (isPageOf(url, '/marketplace/')) {
      const words = textsOf(html).map(({ text }) => text);
      for (const text of words) for (const m of text.matchAll(/\b(verified|signed)\b/gi)) found.push(`${url}: the marketplace page says "${m[1]}"`);
    }
    // A paragraph that names Remote Link states its price: an amount there is
    // EUR 2.99 a month or EUR 24.99 a year, in euros, when it is a price by
    // the month or by the year, or when its sentence names Remote Link too.
    // Other amounts in such a paragraph (a shopping list in a document) are
    // left alone.
    for (const block of blocksOf(html)) {
      if (!/Remote Link/i.test(block)) continue;
      for (const sentence of block.split(/(?<=[.!?;:])\s+(?=[A-Z"“(])/)) {
        for (const m of sentence.matchAll(PRICE)) {
          const amount = (m[2] ?? m[3]).replace(',', '.');
          const currency = m[1] ?? m[4];
          const after = sentence.slice(m.index + m[0].length, m.index + m[0].length + 16).toLowerCase();
          const per = /^\s*(a|per|\/)\s*month|^\s*monthly/.test(after) ? 'month' : /^\s*(a|per|\/)\s*year|^\s*yearly/.test(after) ? 'year' : '';
          if (!per && !/Remote Link/i.test(sentence)) continue;
          if (!isEuro(currency) || !Object.values(PRICES).includes(amount) || (per && PRICES[per] !== amount)) found.push(`${url}: "${m[0]}${per ? ` a ${per}` : ''}" beside Remote Link, whose price is EUR ${PRICES.month} a month or EUR ${PRICES.year} a year`);
        }
      }
    }
  }
  return found;
};

// No sum of money in what a visitor reads on the site's own pages (the
// text outside code, the attributes read aloud, the title and the
// description; a dollar sign in a command is not money), but on
// the pages of MONEY_PAGES in any language; the documents and the release
// notes are not held to it.
export const moneyProblems = (site) => {
  const found = [];
  for (const [url, html] of site.pages) {
    if (MONEY_PAGES.some((path) => isPageOf(url, path)) || url.startsWith('/docs/') || url.startsWith('/releases/')) continue;
    const words = [
      ...blocksOf(html.replace(/<(pre|code|kbd|samp)\b[\s\S]*?<\/\1\s*>/gi, ' ')),
      ...textsOf(html).filter(({ where }) => where !== 'text').map(({ text }) => text),
    ];
    for (const text of words) for (const m of text.matchAll(MONEY)) found.push(`${url}: "${m[0]}" is a sum of money; only ${MONEY_PAGES.join(' and ')} names one`);
  }
  return found;
};

export const names = step('the service\'s names: only hosts it has, no e-mail address, the homes\' domain only after a home\'s name', ({ site }) => {
  for (const url of site.files.filter((name) => /\.(html|css|txt|svg|js|xml)$/.test(name) || name.endsWith('/'))) {
    for (const problem of namesProblems(site.pages.get(url) ?? site.read(url).toString('utf8'))) fail(`${url} names ${problem}`);
  }
});

// 7. What the pages claim.
export const truth = step('truth: no link to a file of a release while no release is public, no "verified" or "signed" on the marketplace page, Remote Link at its one price, no page names Home Assistant', ({ site }) => {
  for (const problem of truthProblems(site)) fail(problem);
  const price = (text) => testSite({ '/remote-link/': testPage({ url: '/remote-link/', body: `<p>${text}</p>` }) });
  const cases = proves(
    (input) => truthProblems(input.site, input.rules ?? RULES),
    'what the pages claim',
    [
      [{ site: testSite({ '/download/': testPage({ url: '/download/', body: '<a href="https://github.com/homesm/homesm/releases/download/v0.1.0/homesm-0.1.0-linux-x86_64.tar.gz">Download</a>' }) }), rules: { ...RULES, published: false } }, 'links to https://github.com/homesm/homesm/releases/download/v0.1.0/homesm-0.1.0-linux-x86_64.tar.gz while'],
      [{ site: testSite({ '/marketplace/': testPage({ url: '/marketplace/', body: '<p>Every item is verified.</p>' }) }) }, 'the marketplace page says "verified"'],
      [{ site: testSite({ '/docs/vision/': testPage({ url: '/docs/vision/', body: '<p>As capable as Home Assistant.</p>' }) }) }, 'names "Home Assistant"'],
      [{ site: testSite({ '/docs/x/': testPage({ url: '/docs/x/', body: '<span title="docs/research/home-assistant/README.md">study</span>' }) }) }, 'names "home-assistant"'],
      [{ site: testSite({ '/de/marketplace/': testPage({ url: '/de/marketplace/', body: '<p><b>Signed</b> by us.</p>' }) }) }, 'the marketplace page says "Signed"'],
      [{ site: testSite({ '/marketplace/': testPage({ url: '/marketplace/', head: '<meta name="description" content="Signed items">' }) }) }, 'the marketplace page says "Signed"'],
      [{ site: price('HomeSM Remote Link costs EUR 3.99 a month.') }, '"EUR 3.99 a month" beside Remote Link'],
      [{ site: price('Remote Link: <strong>EUR 24.99 a month</strong>.') }, '"EUR 24.99 a month" beside Remote Link'],
      [{ site: price('Remote Link costs 2,99 € a year.') }, '"2,99 € a year" beside Remote Link'],
      [{ site: price('Remote Link, €1.99 per month.') }, '"€1.99 a month" beside Remote Link'],
      [{ site: price('HomeSM Remote Link is paid. It costs EUR 1.99 a month for each home.') }, '"EUR 1.99 a month" beside Remote Link'],
      [{ site: price('HomeSM Remote Link costs EUR 9 for each home.') }, '"EUR 9" beside Remote Link'],
      [{ site: price('HomeSM Remote Link costs USD 3.49 a month.') }, '"USD 3.49 a month" beside Remote Link'],
      [{ site: price('Remote Link: 2.49 euros a month.') }, '"2.49 euros a month" beside Remote Link'],
      [{ site: price('HomeSM Remote Link costs USD 2.99 a month.') }, '"USD 2.99 a month" beside Remote Link'],
      [{ site: price('Remote Link: 2,99 zł a month.') }, '"2,99 zł a month" beside Remote Link'],
      [{ site: price('Remote Link costs $24.99 a year.') }, '"$24.99 a year" beside Remote Link'],
      [{ site: price('Remote Link costs SEK 2.99 a month.') }, '"SEK 2.99 a month" beside Remote Link'],
    ],
    [
      [{ site: price('HomeSM Remote Link: EUR 2.99 a month or EUR 24.99 a year, plus VAT where it applies.') }, 'the price of Remote Link'],
      [{ site: price('Remote Link: 2,99 € a month, or 24.99 euros a year.') }, 'the price of Remote Link with the sign and the word'],
      [{ site: testSite({ '/docs/x/': testPage({ url: '/docs/x/', body: '<p>Energy costs 0.2867 € a month here.</p><p>Remote Link is paid.</p>' }) }) }, 'another price in a paragraph without Remote Link'],
      [{ site: testSite({ '/docs/x/': testPage({ url: '/docs/x/', body: '<p>A list shows "In the cart: €3.59 of €27.86". The home is reached through Remote Link.</p>' }) }) }, 'other amounts beside Remote Link that are not a price by the month or the year'],
      [{ site: testSite({ '/download/': testPage({ url: '/download/', body: '<a href="https://github.com/homesm/homesm/releases/download/v0.1.0/homesm-0.1.0-linux-x86_64.tar.gz">Download</a>' }) }), rules: { ...RULES, published: true } }, 'a link to a file of a release once a release is public'],
      [{ site: testSite({ '/docs/modules/mqtt/': testPage({ url: '/docs/modules/mqtt/', body: '<p>Devices announce themselves under <code>homeassistant/</code>.</p>' }) }) }, 'a protocol identifier in code'],
    ],
  );
  return `${cases} test cases`;
});

// No sum of money on the site's own pages but where the price is stated.
export const money = step(`money: no sum of money on the site's own pages but ${MONEY_PAGES.join(' and ')}; the documents and the release notes as written`, ({ site }) => {
  for (const problem of moneyProblems(site)) fail(problem);
  const page = (url, body, head = '') => testSite({ [url]: testPage({ url, body, head }) });
  const titled = (url, title) => testSite({ [url]: testPage({ url }).replace('<title>Test</title>', `<title>${title}</title>`) });
  const cases = proves(
    moneyProblems,
    'a sum of money',
    [
      [page('/', '<p>A board for $50.</p>'), '/: "$50" is a sum of money'],
      [page('/', '<p>It costs 5 $ a month.</p>'), '"5 $"'],
      [page('/download/', '<p>From USD 35.</p>'), '"USD 35"'],
      [page('/de/download/', '<p>Nur EUR 2.99 im Monat.</p>'), '/de/download/: "EUR 2.99"'],
      [page('/fr/', '<p>Seulement 2,99 € par mois.</p>'), '"2,99 €"'],
      [page('/', '<p>Under £30.</p>'), '"£30"'],
      [page('/', '<p>Under ¥500.</p>'), '"¥500"'],
      [page('/about/', "<p>Share capital: SEK 20'000.</p>"), "/about/: \"SEK 20'000\""],
      [page('/', '<p>A <b>$</b>50 board.</p>'), '"$50"'],
      [page('/', '<p>Boards</p>', '<meta name="description" content="A whole home on a 50 EUR board">'), '"50 EUR"'],
      [page('/', '<img src="/x.webp" alt="A board for €35">'), '"€35"'],
      [titled('/about/', 'Hardware from $35'), '/about/: "$35"'],
      ...[
        ['/pl/', '2,99 zł'], ['/cs/', '100 Kč'], ['/sv/', '29 kr'], ['/hu/', '20 Ft'], ['/ro/', '10 lei'], ['/ja/', '3 000 円'], ['/zh-hans/', '3000 ¥'],
        ['/', '500 ₽'], ['/uk/', '50 ₴'], ['/', '50 руб'], ['/uk/', '50 грн'], ['/fr/', '5 euros'], ['/es/', '5 Euros'], ['/', '10 dollars'],
        ['/fr/', '20 francs'], ['/pl/', 'PLN 5'], ['/ar/', '5 SAR'], ['/ar/', 'MAD 30'], ['/ar/', '30 د.م.'], ['/', 'CA$5'], ['/pt/', 'R$ 10'],
        ['/tr/', '₺20'], ['/ko/', '₩5000'], ['/he/', '₪20'], ['/ar/', '٢٫٩٩ €'], ['/zh-hans/', '3 元'], ['/fr/', '20 F CFA'],
      ].map(([url, sum]) => [page(url, `<p>Nur ${sum} im Monat.</p>`), `"${sum}"`]),
    ],
    [
      [page('/remote-link/', '<p>EUR 2.99 a month or EUR 24.99 a year.</p>'), 'the page of Remote Link'],
      [page('/docs/x/', '<p>In the cart: €3.59 of €27.86.</p>'), 'a document'],
      [page('/releases/0.1.0/', '<p>Fixes $5 shown as 5.</p>'), 'the release notes'],
      [page('/', '<p>About 50 MB, 3 ms, under 1 s, 512 MB, 2026, version 0.1.0, $HOME, USDA 5, EURO 7, TRY it, 5 tries.</p><pre>echo $1</pre>'), 'numbers and words that are not money'],
      [page('/', '<p>Q3 2026, an L2 cache, R2, 6 ft, 5 km, 3 kraft, 2 krabice, 4 Lei-Bänder, 12 Ftp, 10 leis.</p>'), 'letters beside a number that are not money'],
      [page('/ja/', '<p>5レイヤーの設計です</p>'), 'five layers in Japanese'],
    ],
  );
  return `${cases} test cases`;
});
