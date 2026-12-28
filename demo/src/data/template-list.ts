/**
 * The page templates as plain data. src/routes.ts reads this list, so every
 * template gets its route, its prerendered page and its sitemap entry.
 * The markup lives in examples/templates/<slug>.html (joined in ./templates.ts).
 */
export interface TemplateInfo {
  slug: string;
  name: string;
  /** One sentence for the index card, the page lead and the meta description. */
  summary: string;
  /** What to look at, one short sentence each. Backticks become inline code. */
  notes: string[];
}

export const TEMPLATE_LIST: TemplateInfo[] = [
  {
    slug: 'ops-dashboard',
    name: 'Ops dashboard',
    summary:
      'A control room for a relay network: app shell, sidebar, readouts, an incident table and a live log.',
    notes: [
      '`cyber-app` lays out header, sidebar, main and aside by its own width. Below 48rem the sidebar becomes a popover the menu button opens.',
      'A link to a place on the same page leaves that popover open until the next tap outside. To close it at once, add `onclick="if (event.target.closest(\'a\')) this.hidePopover()"` to `cyber-app__sidebar`.',
      "The chart is inline SVG that reads the theme's tokens, so it follows `data-theme`. For live data use cybercore-charts.",
      'The dial and the three native `<meter>`s share their thresholds: `--gauge-warning` and `--gauge-danger` on one, `low` and `high` on the others.',
    ],
  },
  {
    slug: 'comms',
    name: 'Comms',
    summary:
      'A crew channel: a tree of channels and nodes, the conversation in the middle, signal, figures and the month of runs beside it.',
    notes: [
      'The conversation is as tall as the window. Its log opens at the last message and stays there, by layout alone, and the message field never leaves the screen.',
      'Channels and nodes are nested lists with `<details>`. `aria-current="page"` marks the open channel and lights the trace that leads to it.',
      'The dial reads one number, `--gauge-value`. Write the same number to `aria-valuenow`, and to `aria-valuetext` with its unit.',
      'Sending is a plain form post. To append messages from a script, set their text with `textContent`, never as HTML.',
      'On a phone the channels move into the menu, and the figures follow under the conversation.',
    ],
  },
  {
    slug: 'sign-in',
    name: 'Sign in',
    summary:
      'An access terminal with native form validation, password manager support and room for a second way in.',
    notes: [
      'Field errors come from the browser: `required` and `minlength` drive `:user-invalid`, so nothing turns red before the visitor has typed or tried to submit.',
      '`autocomplete` values let password managers and passkeys fill the form.',
      '"Use a passkey" is a placeholder. Call `navigator.credentials.get()` from your own script, or remove the button.',
      '`data-theme="scarlet"` on `<html>` is the whole colour scheme.',
    ],
  },
  {
    slug: 'landing-page',
    name: 'Landing page',
    summary:
      'A product page with a glitching headline, feature frames, pricing, questions and a footer.',
    notes: [
      'The ticker pauses on hover, on focus and with its checkbox. Under reduced motion it stands still and wraps.',
      'The questions are `<details>` with a shared `name`, so opening one closes the other.',
      'The mesh diagram is inline SVG on theme tokens. Swap `data-theme` and it changes colour with the page.',
    ],
  },
  {
    slug: 'console',
    name: 'Console chat',
    summary:
      'A terminal for talking to an agent: sessions on the side, the transcript in the middle, a prompt that stays put.',
    notes: [
      'The transcript is an ordered list with a heading per message, so screen readers can jump from one to the next.',
      'The prompt sticks to the bottom of the page. Focus it from anywhere with the skip link.',
      'Added and removed lines carry a sign as well as a colour. The sign is not part of the copied text.',
    ],
  },
  {
    slug: 'settings',
    name: 'Settings',
    summary:
      'Account settings with grouped fields, switches, sessions and a danger zone that asks twice.',
    notes: [
      'Delete asks again in a native `<details>`, so it works in every supported browser without a script.',
      'Each switch takes its name from the row through `aria-labelledby`.',
      'The save bar is `position: sticky`, so it stays in reach without covering the last section.',
    ],
  },
];
