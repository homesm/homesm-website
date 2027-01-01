#!/usr/bin/env node
// Only the check of the texts, for whoever translates: every language with
// texts in site/i18n, live, draft or planned, has every line of English's,
// with its blanks, marked links, plural forms and lists (docs/languages.md).
// It needs no build and takes a moment; the full check (tools/check.sh) runs
// the same step.
//
//   npm run check:texts

import { problems, runStep } from './check/common.mjs';
import { texts } from './check/languages.mjs';

await runStep(texts);
if (problems.length) {
  console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}:`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log('Texts check passed');
