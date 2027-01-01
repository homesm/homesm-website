// A page module that takes its command from running.md (ctx.running).
import { codeBox, html } from '../../../site/components/index.mjs';

export const path = '/commands/';
export const localized = false;

export function render(ctx) {
  return {
    title: 'Commands',
    description: 'A page module that takes its command from running.md.',
    bodyClass: 'page-commands',
    body: html`<div class="wrap">
<h1>Commands</h1>
${codeBox(ctx, ctx.running('On a machine', 2, 'second command'))}
</div>`,
  };
}
