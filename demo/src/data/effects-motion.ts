import type { ModuleDoc } from './types';

const NODES = [
  { name: 'Relay 04', text: 'Kabuki. Twelve nodes, one silent.', colour: '' },
  { name: 'Relay 11', text: 'Watson. Back since 02:14.', colour: ' cyber-power-on--yellow' },
  { name: 'Relay 17', text: 'Pacifica. Do not touch.', colour: ' cyber-power-on--magenta' },
];

const powerOnDoc: ModuleDoc = {
  slug: 'power-on',
  name: 'Power on',
  summary:
    'A tube warming up: a white line sweeps across, opens into the box and settles. Dialogs and popovers collapse again when they close.',
  behaviour: 'no-js',
  thumbnail: `<section class="cyber-card cyber-power-on">
  <h3 class="cyber-card__title">Relay 04</h3>
  <p class="cyber-card__body">Signal in 0.7 seconds.</p>
</section>`,
  examples: [
    {
      id: 'dialog',
      title: 'Dialog and popover',
      description:
        'One class on the `<dialog>` or the `popover`. It plays every time one opens, and in reverse as it closes, where the browser can keep it on screen for that. `--power-on-duration` and `--power-on-delay` set the time.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-gap-sm">
  <button class="cyber-btn" type="button" commandfor="cold-start" command="show-modal">Cold start</button>
  <button class="cyber-btn cyber-btn--ghost" type="button" popovertarget="tube-info">Tube status</button>
</div>

<dialog class="cyber-dialog cyber-power-on" id="cold-start" aria-labelledby="cold-start-title" closedby="any">
  <form class="cyber-modal__header" method="dialog">
    <h2 class="cyber-modal__title" id="cold-start-title">Deck is up</h2>
    <button class="cyber-modal__close" aria-label="Close"></button>
  </form>
  <div class="cyber-modal__body">All rails at nominal voltage. The coffee is not.</div>
  <form class="cyber-modal__footer" method="dialog">
    <button class="cyber-btn">Power off</button>
  </form>
</dialog>

<div class="cyber-popover cyber-power-on" id="tube-info" popover>
  <h3 class="cyber-popover__title">Tube status</h3>
  <p>Warm, 61 percent of its life left.</p>
</div>`,
      js: `// Only for browsers without \`command\` on buttons.
if (!('command' in HTMLButtonElement.prototype)) {
  const dialog = document.querySelector('#cold-start');
  const button = document.querySelector('[commandfor="cold-start"]');
  button.addEventListener('click', () => dialog.showModal());
}`,
    },
    {
      id: 'shown',
      title: 'When it is shown again',
      description:
        'Whatever takes the box out of `display: none` plays it again: `hidden`, a class of your own, a framework that renders it late.',
      html: `<div class="cyber-flex cyber-flex-col cyber-items-start cyber-gap-md">
  <button class="cyber-btn cyber-btn--green" type="button" id="cam-switch" aria-expanded="true" aria-controls="cam-04">Camera 04</button>
  <section class="cyber-card cyber-power-on cyber-power-on--green" id="cam-04">
    <h3 class="cyber-card__title">Loading dock</h3>
    <p class="cyber-card__body">02:14:52 Motion in sector B. Probably the cat.</p>
  </section>
</div>`,
      js: `const button = document.querySelector('#cam-switch');
const picture = document.querySelector('#cam-04');

button.addEventListener('click', () => {
  picture.hidden = !picture.hidden;
  button.setAttribute('aria-expanded', String(!picture.hidden));
});`,
    },
    {
      id: 'row',
      title: 'One after the other',
      description:
        '`cyber-power-on--stagger` starts each sibling a little after the one before it, `--power-on-step` apart. `cyber-power-on--view` waits until the box scrolls into view, in browsers that can start an animation from the scroll (Chrome and Edge from 146). Elsewhere it plays with the page.',
      html: `<div class="cyber-grid--3 cyber-gap-md">
${NODES.map(
  ({
    name,
    text,
    colour,
  }) => `  <section class="cyber-card cyber-power-on cyber-power-on--stagger cyber-power-on--view${colour}">
    <div class="cyber-card__header"><h3 class="cyber-card__title">${name}</h3></div>
    <p class="cyber-card__body">${text}</p>
  </section>`
).join('\n')}
</div>`,
    },
  ],
  accessibility: [
    'Under reduced motion the box is simply there, and dialogs open and close at once.',
    'It flashes once, while the picture is still a thin line. It never repeats by itself.',
    'The content is in the page from the start, so screen readers, search and links reach it before the picture opens. Nothing around it moves.',
    'Keep it for what has just arrived: a dialog, a panel, the first row of a dashboard. A page where everything powers on is a page where nothing does.',
  ],
};

const LOG = [
  ['23:10', 'Left the van two blocks out. Rain helps.'],
  ['23:42', 'Service lift. Badge cloned from the night cook.'],
  ['00:05', 'Vault 12. The door is older than the building.'],
  ['00:31', 'Inside. One drone, asleep on its charger.'],
  ['01:02', 'Out by the river. It is always the river.'],
];

const scrollProgressDoc: ModuleDoc = {
  slug: 'scroll-progress',
  name: 'Scroll progress',
  summary:
    'Light that follows the scroll: a reading bar, a rail down the side of a section and a back-to-top button in a ring that fills up.',
  behaviour: 'no-js',
  thumbnail: `<div style="display: grid; gap: 1rem">
  <p class="cyber-font-mono">CHAPTER 3 / 64%</p>
  <div class="cyber-scroll-progress cyber-scroll-progress--segmented" style="--scroll-progress-source: none; display: block; position: relative; width: 64%"></div>
</div>`,
  examples: [
    {
      id: 'page',
      title: 'Reading bar',
      description:
        'One element anywhere in the page, pinned to the top edge of the window. Scroll this page and look up. Colour classes as everywhere else, `--scroll-progress-size` for its height.',
      html: `<div class="cyber-scroll-progress" aria-hidden="true"></div>
<p class="cyber-font-mono cyber-text-secondary">The bar is at the top edge of the window.</p>`,
    },
    {
      id: 'parent',
      title: 'For one article',
      description:
        '`cyber-scroll-progress--parent` measures the element it stands in, so a footer or a comment thread does not count. `inset` moves the bar, `cyber-scroll-progress--segmented` cuts it into cells.',
      html: `<article>
  <div class="cyber-scroll-progress cyber-scroll-progress--parent cyber-scroll-progress--segmented cyber-scroll-progress--magenta" style="inset: auto 0 0" aria-hidden="true"></div>
  <h3>Field notes</h3>
  <p class="cyber-text-secondary">This one runs along the bottom edge, from the first line of these notes to the last.</p>
</article>`,
    },
    {
      id: 'rail',
      title: 'Rail',
      description:
        '`cyber-scroll-progress--rail` runs down the start edge of its parent and is lit as far as the middle of the window.',
      html: `<section style="padding-inline-start: 2rem">
  <div class="cyber-scroll-progress cyber-scroll-progress--rail cyber-scroll-progress--green" aria-hidden="true"></div>
  <ol class="cyber-flex cyber-flex-col cyber-gap-xl" style="list-style: none">
${LOG.map(
  ([time, text]) =>
    `    <li><p class="cyber-font-mono cyber-text-green">${time}</p><p>${text}</p></li>`
).join('\n')}
  </ol>
</section>`,
    },
    {
      id: 'to-top',
      title: 'Back to top',
      description:
        'A link that comes with the first scroll, in the bottom corner of the window. The ring around it fills up with the page. For the page itself use `href="#top"`, which needs no element of that name.',
      html: `<p class="cyber-font-mono cyber-text-secondary" id="chapter-one">The button is in the bottom corner of the window. It leads back here.</p>
<a class="cyber-to-top" href="#chapter-one" aria-label="Back to the first chapter"></a>`,
    },
  ],
  accessibility: [
    'The bars are decoration: give them `aria-hidden="true"`. The scrollbar already tells everyone else.',
    'Nothing takes room in the layout, so nothing shifts, with or without support for scroll-driven animation (Chrome 115, Safari 26, Firefox 159).',
    'Without support and under reduced motion there is no bar, the rail and the ring are lit from end to end, and the button is there from the start.',
    'At the top of the page the button is hidden from the keyboard as well. Name it with `aria-label`.',
    'A `transform` or a `filter` on an ancestor keeps a pinned bar inside that ancestor. Put the bar for the page directly in `<body>`.',
    '`cyber-scroll-progress--parent` and the rail go by the nearest box that scrolls, and `overflow: hidden` counts as one. `overflow: clip` does not.',
  ],
};

const FRAMES = [
  ['', 'Warp'],
  [' cyber-warp--slice', 'Slice'],
  [' cyber-warp--wipe', 'Wipe'],
  [' cyber-warp--power', 'Power'],
  [' cyber-warp--interlace', 'Interlace'],
];

const warpDoc: ModuleDoc = {
  slug: 'warp',
  name: 'Warp',
  summary:
    'View transitions with a signal problem: jump, slice, wipe, power off or interlace from one state to the next, or from one page to another.',
  behaviour: 'needs-js',
  thumbnail: `<p class="cyber-font-display cyber-font-bold cyber-uppercase">Frame out, frame in</p>
<p class="cyber-font-mono cyber-text-secondary">::view-transition</p>`,
  examples: [
    {
      id: 'states',
      title: 'Between two states',
      description:
        'The class says how an element changes, `document.startViewTransition()` says when. Each button puts its own class on the panel first.',
      html: `<div class="cyber-flex cyber-flex-col cyber-gap-md">
  <div class="cyber-flex cyber-flex-wrap cyber-gap-sm" id="feed-buttons">
${FRAMES.map(
  ([name, label]) =>
    `    <button class="cyber-btn cyber-btn--sm" type="button" data-look="cyber-warp${name}">${label}</button>`
).join('\n')}
  </div>
  <section class="cyber-card cyber-warp" id="feed" aria-live="polite">
    <h3 class="cyber-card__title">Channel 1</h3>
    <p class="cyber-card__body">Curfew lifted in Watson. Acid rain until 04:00.</p>
  </section>
</div>`,
      js: `const channels = [
  ['Channel 1', 'Curfew lifted in Watson. Acid rain until 04:00.'],
  ['Channel 2', 'Kestrel stock halted. The board is in a meeting, in orbit.'],
  ['Channel 3', 'No signal. Somebody is still broadcasting it.'],
];
const feed = document.querySelector('#feed');
let current = 0;

function next() {
  current = (current + 1) % channels.length;
  const [title, text] = channels[current];
  feed.querySelector('h3').textContent = title;
  feed.querySelector('p').textContent = text;
}

document.querySelector('#feed-buttons').addEventListener('click', ({ target }) => {
  const { look } = target.dataset;
  if (!look) return;
  feed.className = \`cyber-card \${look}\`;
  // Browsers without view transitions change at once.
  if (document.startViewTransition) document.startViewTransition(next);
  else next();
});`,
    },
    {
      id: 'pages',
      title: 'Between two pages',
      description:
        'No script. Both pages have this rule in a stylesheet and the class on their root: `<html class="cyber-warp cyber-warp--wipe">`. An element with the same `view-transition-name` on both travels from its old place to its new one.',
      html: `<style>
  @view-transition { navigation: auto; }
</style>

<h2 class="cyber-warp cyber-warp--slice" style="view-transition-name: headline">Night city</h2>`,
    },
  ],
  accessibility: [
    'Under reduced motion every variant becomes `cyber-warp--cut`: the next state is there at once.',
    'The page fades by default while one part of it changes. `cyber-warp cyber-warp--cut` on `<html>` keeps the rest still, and usable during the change.',
    'A view transition moves pictures, not focus and not the reading order. Move focus yourself when the control that started it is gone.',
    'Keep it short: `--warp-duration` on `<html>` is half a second by default, and the page waits for it. `--warp-color` sets the colour of the beam.',
    'Browsers without view transitions change at once (Chrome 125, Safari 18.2 and Firefox 144 have them; between pages it is Chrome 126 and Safari 18.2).',
  ],
};

/** Entrances, page transitions and scroll-linked motion. */
export const MOTION_EFFECT_DOCS: ModuleDoc[] = [powerOnDoc, scrollProgressDoc, warpDoc];
