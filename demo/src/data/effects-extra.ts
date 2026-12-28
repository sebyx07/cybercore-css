import { CREW } from './components-content';

import type { ModuleDoc } from './types';

const beam: ModuleDoc = {
  slug: 'beam',
  name: 'Beam',
  summary: 'A light that travels along the border of any box.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-beam cyber-p-md">
  <p class="cyber-font-display cyber-font-bold cyber-uppercase">Live trace</p>
  <p class="cyber-font-mono cyber-text-secondary">Relay 04, 12 ms</p>
</div>`,
  examples: [
    {
      id: 'basic',
      title: 'Beam',
      html: `<div class="cyber-beam cyber-p-lg">
  <p class="cyber-font-display cyber-font-bold cyber-uppercase">Live trace</p>
  <p class="cyber-font-mono cyber-text-secondary">Relay 04, Kabuki. 12 ms, no packet loss.</p>
</div>`,
    },
    {
      id: 'colours',
      title: 'Colour, width and speed',
      description:
        'Colour classes as everywhere else. `--beam-width` and `--beam-duration` set the rest.',
      html: `<div class="cyber-grid--3 cyber-gap-md">
  <div class="cyber-beam cyber-beam--magenta cyber-p-md">Intrusion</div>
  <div class="cyber-beam cyber-beam--yellow cyber-p-md" style="--beam-width: 4px">Overclocked</div>
  <div class="cyber-beam cyber-beam--green cyber-p-md" style="--beam-duration: 12s">Idle</div>
</div>`,
    },
  ],
  accessibility: [
    'The light stops under reduced motion and rests in a corner. The hairline border stays.',
    'It is decoration. If something is live, say so in the text.',
    'The effect paints on `::before`. For a card or a button, which draw their own frame there, put it on a wrapper.',
  ],
};

const reveal: ModuleDoc = {
  slug: 'reveal',
  name: 'Reveal',
  summary: 'Blocks rise and fade in as they scroll into view, driven by the scroll itself.',
  behaviour: 'no-js',
  thumbnail: `<p class="cyber-font-display cyber-font-bold cyber-uppercase">Scroll to decrypt</p>
<p class="cyber-font-mono cyber-text-secondary">animation-timeline: view()</p>`,
  examples: [
    {
      id: 'basic',
      title: 'Reveal on scroll',
      description:
        'Scroll this page to see it. `--reveal-from` is where the block comes from, as `x y`.',
      html: `<div class="cyber-grid--3 cyber-gap-md">
  <section class="cyber-card cyber-reveal">
    <div class="cyber-card__header"><h3 class="cyber-card__title">Recon</h3></div>
    <p class="cyber-card__body">Two nights, three drones, one floor plan.</p>
  </section>
  <section class="cyber-card cyber-reveal" style="--reveal-from: -4rem 0">
    <div class="cyber-card__header"><h3 class="cyber-card__title">Entry</h3></div>
    <p class="cyber-card__body">Service lift, badge cloned from the night cook.</p>
  </section>
  <section class="cyber-card cyber-reveal" style="--reveal-from: 4rem 0">
    <div class="cyber-card__header"><h3 class="cyber-card__title">Exit</h3></div>
    <p class="cyber-card__body">The river. It is always the river.</p>
  </section>
</div>`,
    },
  ],
  accessibility: [
    'Without support for scroll-driven animation, on paper and under reduced motion, the block is simply there. Nothing depends on script.',
    'The block is in the page from the start, so search, screen readers and links to it work before it is seen.',
    'Use it on whole blocks below the fold. The headline and the first action should not wait for a scroll.',
  ],
};

const TICKER = [
  'Curfew lifted in Watson',
  'Acid rain until 04:00',
  'Relay 17 back online',
  'Kestrel stock halted',
];
const tickerGroup = (attributes: string) => `    <ul class="cyber-marquee__group"${attributes}>
${TICKER.map((line) => `      <li>${line}</li>`).join('\n')}
    </ul>`;

const marquee: ModuleDoc = {
  slug: 'marquee',
  name: 'Marquee',
  summary: 'An endless ticker that pauses on hover and on focus, and stops with a checkbox.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-marquee cyber-font-mono">
  <div class="cyber-marquee__track">
${tickerGroup('')}
${tickerGroup(' aria-hidden="true"')}
  </div>
</div>`,
  examples: [
    {
      id: 'basic',
      title: 'Net feed',
      description:
        'Repeat the group once with `aria-hidden="true"`: the copy fills the gap while the first one leaves. A checkbox anywhere in `cyber-marquee` stops it: the copy goes away and the items wrap.',
      html: `<div class="cyber-marquee cyber-font-mono" role="region" aria-label="Latest from the net">
  <div class="cyber-marquee__track">
${tickerGroup('')}
${tickerGroup(' aria-hidden="true"')}
  </div>
  <label class="cyber-chip"><input type="checkbox"> Stop feed</label>
</div>`,
    },
  ],
  accessibility: [
    'Keep the checkbox. Text that moves for more than five seconds needs a way to stop it that works without a mouse (WCAG 2.2.2).',
    'Under reduced motion the ticker stops, the copy disappears and the items wrap, so all of them can be read.',
    'The copy is hidden from assistive tech. If the items are links, add `inert` to the copy as well, or the keyboard visits each link twice.',
    'Set `--marquee-duration` so a line can be read comfortably. Longer lists need more time.',
  ],
  keyboard: [
    { keys: 'Space', action: 'On the checkbox: stops the ticker and starts it again.' },
    { keys: 'Tab', action: 'Focus on a link inside the ticker pauses it until focus leaves.' },
  ],
};

const typing: ModuleDoc = {
  slug: 'typing',
  name: 'Typing',
  summary: 'One line, typed out once behind a block cursor.',
  behaviour: 'no-js',
  thumbnail: `<p class="cyber-typing" style="--typing-chars: 16">Wake up, runner.</p>`,
  examples: [
    {
      id: 'basic',
      title: 'Typed line',
      description:
        'Set `--typing-chars` to the number of characters in the line. `--typing-speed` is the time per character and `--typing-delay` waits before the first.',
      html: `<p class="cyber-typing" style="--typing-chars: 29">Wake up. The city is offline.</p>
<p class="cyber-typing cyber-text-secondary" style="--typing-chars: 28; --typing-delay: 2s">Relay 04 is the only one up.</p>`,
    },
  ],
  accessibility: [
    'The whole sentence is in the page from the start, so screen readers read it once, complete.',
    'The line takes its final width at once. Nothing around it moves while it types.',
    'Under reduced motion the full line is shown with a steady cursor.',
    'It stays on one line. Keep it short enough for a phone.',
  ],
};

const hologram: ModuleDoc = {
  slug: 'hologram',
  name: 'Hologram',
  summary: 'A projection: any image or text tinted to one hue, with a slow refresh line.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-hologram" style="text-align: center; padding: 2rem 1rem 1.25rem">
  <p style="font: 700 3rem/1 var(--font-orbitron)">K-7</p>
  <p class="cyber-font-mono">Kestrel dropship</p>
</div>`,
  examples: [
    {
      id: 'basic',
      title: 'Projected portrait',
      description:
        'Everything inside takes the hue and keeps its own light and dark, so a picture stays recognisable.',
      html: `<div class="cyber-grid--2 cyber-gap-md">
  <figure class="cyber-hologram" style="text-align: center; padding: 2rem 1rem 1rem">
    <img src="${CREW}/kade.svg" alt="Kade Oduya, half of the face replaced by plating" width="176" height="176">
    <figcaption class="cyber-font-mono">Kade Oduya, incoming call</figcaption>
  </figure>
  <figure class="cyber-hologram cyber-hologram--magenta" style="text-align: center; padding: 2rem 1rem 1rem">
    <img src="${CREW}/moth.svg" alt="Moth, face hidden in a hood" width="176" height="176">
    <figcaption class="cyber-font-mono">Moth, wanted</figcaption>
  </figure>
</div>`,
    },
  ],
  accessibility: [
    'Text inside takes `--color-text-primary`, without stripes. The top 1.5rem fade out, so start text below them.',
    'The refresh line takes seven seconds to cross and does not flash. It rests in the middle under reduced motion.',
    'The projection ignores pointer events. Controls inside work, but a hologram is a poor place for them.',
  ],
};

const gridFloor: ModuleDoc = {
  slug: 'grid-floor',
  name: 'Grid floor',
  summary: 'A synthwave floor that runs to the horizon behind a section, with an optional sun.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-grid-floor cyber-grid-floor--sun" style="--grid-floor-cell: 2.5rem; height: 12rem"></div>`,
  examples: [
    {
      id: 'sun',
      title: 'Hero with a sun',
      html: `<section class="cyber-grid-floor cyber-grid-floor--magenta cyber-grid-floor--sun" style="--grid-floor-height: 11rem; padding: 2rem 1rem 20rem; text-align: center">
  <h2 style="font: 900 var(--text-4xl)/1.1 var(--font-orbitron)">NIGHT DRIVE</h2>
  <p>Friday, 23:00. Bring your own headlights.</p>
</section>`,
    },
    {
      id: 'plain',
      title: 'Horizon, cell size and colour',
      description:
        '`--grid-floor-height` is how far up the horizon sits, `--grid-floor-cell` the size of a tile.',
      html: `<section class="cyber-grid-floor" style="--grid-floor-height: 65%; --grid-floor-cell: 6rem; padding: 3rem 1.5rem 12rem">
  <p class="cyber-font-mono">Simulation 12. Empty lot, no weather.</p>
</section>`,
    },
  ],
  accessibility: [
    'The floor sits behind the content and ignores the pointer.',
    'It stands still under reduced motion and fades back when the user asks for more contrast.',
    'Place text above the horizon, where the background is flat. Over the sun or the grid, check the contrast.',
  ],
};

const crt: ModuleDoc = {
  slug: 'crt',
  name: 'CRT',
  summary: 'A glass tube around any content: bulged edges, vignette, scanlines and a glare.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-crt cyber-crt--green">
  <p class="cyber-font-mono cyber-text-green">CAM 04 / LOADING DOCK<br>02:14:07 NO MOTION</p>
</div>`,
  examples: [
    {
      id: 'basic',
      title: 'Tube',
      html: `<div class="cyber-crt cyber-crt--green">
  <p class="cyber-font-mono cyber-text-green">CAM 04 / LOADING DOCK</p>
  <p class="cyber-font-mono cyber-text-green">02:14:07 NO MOTION</p>
  <p class="cyber-font-mono cyber-text-green">02:14:52 MOTION, SECTOR B</p>
</div>`,
    },
    {
      id: 'curve',
      title: 'Flatter glass',
      description: '`--crt-curve` sets how far the edges bulge.',
      html: `<div class="cyber-crt cyber-crt--yellow" style="--crt-curve: 0.5rem">
  <p class="cyber-font-mono cyber-text-yellow">INSERT COIN</p>
</div>`,
    },
  ],
  accessibility: [
    'Nothing in it moves. Add the scanline or noise effects if you want life, they stop under reduced motion.',
    'The vignette darkens the corners. The padding keeps text out of them.',
    'The glass ignores pointer events, so controls behind it work.',
  ],
};

export const EXTRA_EFFECT_DOCS: ModuleDoc[] = [
  beam,
  reveal,
  marquee,
  typing,
  hologram,
  gridFloor,
  crt,
];
