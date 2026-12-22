/** The 1.0 band on the home page. Every `to` is a route; tests/demo-site.test.ts checks. */
export interface NewsItem {
  title: string;
  /** Default-bundle markup shown above the text, or the template to frame there. */
  preview: { html: string } | { template: string };
  text: string;
  links: { label: string; to: string }[];
}

export const WHATS_NEW: NewsItem[] = [
  {
    title: 'Whole applications',
    preview: { template: 'ops-dashboard' },
    text: 'An app shell with a sidebar that folds into a menu on small screens, toolbars, drawers and popovers. All open without a script.',
    links: [
      { label: 'App shell', to: '/components/app' },
      { label: 'Sidebar', to: '/components/sidebar' },
      { label: 'Drawer', to: '/components/drawer' },
      { label: 'Popover', to: '/components/popover' },
      { label: 'Toolbar', to: '/components/toolbar' },
      { label: 'Command', to: '/components/command' },
    ],
  },
  {
    title: 'Data with a pulse',
    preview: {
      html: `<div class="cyber-grid--2 cyber-items-center">
  <ol class="cyber-timeline" role="list">
    <li class="cyber-timeline__item cyber-timeline__item--done"><p class="cyber-timeline__title">Scan</p></li>
    <li class="cyber-timeline__item" aria-current="step"><p class="cyber-timeline__title">Pair the key</p></li>
    <li class="cyber-timeline__item"><p class="cyber-timeline__title">Deploy</p></li>
  </ol>
  <div>
    <dl class="cyber-dl cyber-mb-sm">
      <div><dt>Uplink</dt><dd>82 ms</dd></div>
      <div><dt>Nodes</dt><dd>126 / 128</dd></div>
    </dl>
    <meter class="cyber-meter cyber-meter--lg" min="0" max="100" value="82">82%</meter>
  </div>
</div>`,
    },
    text: 'Timelines, steppers, meters, spec sheets, code with real line numbers and a carousel on scroll snap.',
    links: [
      { label: 'Timeline', to: '/components/timeline' },
      { label: 'Stepper', to: '/components/stepper' },
      { label: 'Meter', to: '/components/meter' },
      { label: 'Code', to: '/components/code' },
      { label: 'List', to: '/components/list' },
      { label: 'Carousel', to: '/components/carousel' },
    ],
  },
  {
    title: 'Seven new effects',
    preview: {
      html: `<div class="cyber-beam cyber-scanlines cyber-p-lg cyber-text-center">
  <p class="cyber-glitch cyber-font-display cyber-font-bold cyber-uppercase" data-text="Signal locked" style="font-size: var(--text-3xl)">Signal locked</p>
</div>`,
    },
    text: 'Light that runs along a border, a floor to the horizon, a glass tube, a hologram. Each one stops for reduced motion.',
    links: [
      { label: 'Beam', to: '/effects/beam' },
      { label: 'Grid floor', to: '/effects/grid-floor' },
      { label: 'CRT', to: '/effects/crt' },
      { label: 'Hologram', to: '/effects/hologram' },
      { label: 'Marquee', to: '/effects/marquee' },
      { label: 'Typing', to: '/effects/typing' },
    ],
  },
  {
    title: 'Every example is editable',
    preview: {
      html: `<div class="cyber-flex cyber-items-center cyber-gap-sm cyber-mb-sm">
  <button class="cyber-btn cyber-btn--magenta" type="button">Jack in</button>
</div>
<figure class="cyber-code">
  <pre class="cyber-code__body"><code><span class="cyber-code__line">&lt;button class="cyber-btn cyber-btn--magenta"&gt;</span>
<span class="cyber-code__line">  Jack in<span class="cyber-terminal__cursor" style="--terminal-color: var(--color-accent)"></span></span>
<span class="cyber-code__line">&lt;/button&gt;</span></code></pre>
</figure>`,
    },
    text: 'Press Edit on any example and change the markup under a live preview. Class names that do not exist are called out as you type.',
    links: [
      { label: 'Edit a button', to: '/components/buttons#colours' },
      { label: 'Edit a dialog', to: '/components/modal#dialog' },
    ],
  },
];
