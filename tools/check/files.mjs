// The files beside the pages.

import { PICTURE } from './weight.mjs';
import { ROBOTS_TXT, fail, step, sha10, ASSET_FOLDERS, RULES, testSite, proves } from './common.mjs';

// What the upload knows how to serve (requirements section 10).
export const UPLOAD_TYPES = ['html', 'css', 'js', 'json', 'txt', 'xml', 'svg', 'png', 'jpg', 'jpeg', 'webp', 'ico', 'woff2', 'webmanifest'];

// The files beside the pages: robots.txt, sitemap.xml and llms.txt only when index is
// open, and else only files under an assets folder named with the hash of
// their content, of a type the upload knows. A style sheet loads nothing but
// such files: no @import, and url() only of a hashed file under /assets/,
// never of a picture: a background picture would load with the page, outside
// the rule of the pictures a page loads at once (weight.mjs).
export const filesProblems = (site, rules = RULES) => {
  const found = [];
  const fileSet = new Set(site.files);
  const others = site.files.filter((url) => !site.pages.has(url));
  for (const url of others) {
    if (url === '/robots.txt') continue;
    if (url === '/sitemap.xml' || url === '/llms.txt') {
      if (rules.index !== 'open') found.push(`${url} is on the site while index is closed`);
      continue;
    }
    const ext = /\.([a-z0-9]+)$/.exec(url)?.[1] ?? '';
    if (!UPLOAD_TYPES.includes(ext)) found.push(`${url}: the upload does not know the type .${ext}`);
    const named = /\.([0-9a-f]{10})\.[a-z0-9]+$/.exec(url)?.[1];
    if (!ASSET_FOLDERS.some((folder) => url.startsWith(folder)) || !named) found.push(`${url} is not an asset named with its hash`);
    else if (named !== sha10(site.read(url))) found.push(`${url}: the hash in the name is not the content's`);
    if (url.endsWith('.css')) {
      const css = site.read(url).toString('utf8');
      if (/@import/i.test(css)) found.push(`${url} imports another style sheet`);
      for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi)) {
        if (!/^\/assets\/[a-z0-9/._-]+\.[0-9a-f]{10}\.[a-z0-9]+$/.test(m[2]) || !fileSet.has(m[2])) found.push(`${url} loads ${m[2] || 'something'} with url(), which is not a hashed file under /assets/`);
        else if (PICTURE.test(m[2])) found.push(`${url} loads the picture ${m[2]} with url(); a page shows a picture with <img>`);
      }
      if (/image-set\(/i.test(css)) found.push(`${url} names pictures with image-set(); a page shows a picture with <img>`);
    }
  }
  return found;
};

// 6. The files beside the pages.
export const files = step('files: robots.txt, sitemap.xml and llms.txt only with index open, else hashed assets of known types; every style sheet, the shared one and each page\'s, loads only hashed files and no picture', ({ site }) => {
  for (const problem of filesProblems(site)) fail(problem);
  const pictureCss = `.a{background:url("/assets/b.${sha10('')}.webp")}`;
  const fontCss = `@font-face{font-family:x;src:url("/assets/f.${sha10('')}.woff2")}`;
  const cases = proves(
    (input) => filesProblems(input, { ...RULES, index: 'closed' }),
    'the files',
    [
      [testSite({}, { '/sitemap.xml': '<urlset/>' }), '/sitemap.xml is on the site while index is closed'],
      [testSite({}, { '/llms.txt': '# x' }), '/llms.txt is on the site while index is closed'],
      [testSite({}, { '/favicon.ico': 'x' }), '/favicon.ico is not an asset named with its hash'],
      [testSite({}, { '/assets/clip.0123456789.mp4': 'x' }), 'the upload does not know the type .mp4'],
      [testSite({}, { '/assets/a.0123456789.css': 'x' }), 'the hash in the name is not the content\'s'],
      [testSite({}, { '/assets/a.css': '@import "b.css";' }), 'imports another style sheet'],
      [testSite({}, { '/assets/a.css': '.a{background:url(/img/x.png)}' }), 'loads /img/x.png with url()'],
      [testSite({}, { '/assets/a.css': '.a{background:url(https://brand.example/x.png)}' }), 'loads https://brand.example/x.png with url()'],
      [testSite({}, { [`/assets/home.${sha10('@import "x.css";')}.css`]: '@import "x.css";' }), 'imports another style sheet'],
      [testSite({}, { [`/assets/a.${sha10(pictureCss)}.css`]: pictureCss, [`/assets/b.${sha10('')}.webp`]: '' }), 'loads the picture /assets/b.'],
      [testSite({}, { '/assets/a.css': '.a{background:image-set("/assets/b.webp" 1x)}' }), 'names pictures with image-set()'],
    ],
    [
      [testSite({}, { '/robots.txt': ROBOTS_TXT, [`/assets/a.${sha10(fontCss)}.css`]: fontCss, [`/assets/f.${sha10('')}.woff2`]: '' }), 'a style sheet that loads a hashed font'],
      [testSite({}, { [`/assets/home.${sha10('.page-home{margin:0}')}.css`]: '.page-home{margin:0}', [`/signed-in/assets/site.${sha10('a{margin:0}')}.css`]: 'a{margin:0}' }), 'a page\'s own sheet, and the shared sheet outside the preview gate'],
    ],
  );
  const others = site.files.filter((url) => !site.pages.has(url));
  return `${others.length} files; ${cases} test cases`;
});
