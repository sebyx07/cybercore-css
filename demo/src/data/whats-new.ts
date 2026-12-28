/** The 1.1 band on the home page. Every `to` is a route; tests/demo-site.test.ts checks. */
export interface NewsItem {
  title: string;
  /** Default-bundle markup shown above the text, or the template to frame there. */
  preview: { html: string } | { template: string };
  text: string;
  links: { label: string; to: string }[];
}

export const WHATS_NEW: NewsItem[] = [
  {
    title: 'A crew channel, ready to join',
    preview: { template: 'comms' },
    text: 'Chat that opens at the last message, trees that light the way to the open item, and a calendar that picks a day or a whole period. None of it needs a script.',
    links: [
      { label: 'Comms template', to: '/templates/comms' },
      { label: 'Chat', to: '/components/chat' },
      { label: 'Tree', to: '/components/tree' },
      { label: 'Calendar', to: '/components/calendar' },
    ],
  },
  {
    title: 'Dials from one number',
    preview: {
      html: `<div class="cyber-grid--2 cyber-items-center">
  <div class="cyber-text-center">
    <div class="cyber-gauge" style="--gauge-value: 72; --gauge-warning: 60; --gauge-danger: 85">
      <span class="cyber-gauge__value">72<span class="cyber-gauge__unit">%</span></span>
      <span class="cyber-gauge__label">Core</span>
    </div>
  </div>
  <div class="cyber-stat cyber-stat--tile">
    <div class="cyber-stat__label">Throughput</div>
    <div class="cyber-stat__value">4.82 <span class="cyber-stat__unit">TB/s</span></div>
    <div class="cyber-stat__delta cyber-stat__delta--up">Up 12%</div>
    <div class="cyber-stat__chart"><svg viewBox="0 0 100 24" preserveAspectRatio="none"><polygon points="0,24 0,20 11,18 22,19 33,15 44,16 56,11 67,12 78,6 89,8 100,2 100,24"/><polyline points="0,20 11,18 22,19 33,15 44,16 56,11 67,12 78,6 89,8 100,2"/></svg></div>
  </div>
</div>`,
    },
    text: 'Gauges with ticks and danger zones that sweep to a new value, and stat tiles with units, trends and sparklines.',
    links: [
      { label: 'Gauge', to: '/components/gauge' },
      { label: 'Stat', to: '/components/stat' },
    ],
  },
  {
    title: 'Pages that jump to light',
    preview: {
      html: `<div class="cyber-beam">
  <figure class="cyber-code">
    <figcaption class="cyber-code__header">On every page of a site</figcaption>
    <pre class="cyber-code__body"><code><span class="cyber-code__line">&lt;html class=&quot;cyber-warp&quot;&gt;</span>
<span class="cyber-code__line">@view-transition {</span>
<span class="cyber-code__line">  navigation: auto;</span>
<span class="cyber-code__line">}</span></code></pre>
  </figure>
</div>`,
    },
    text: 'One class and one line of CSS warp visitors from page to page. Panels and dialogs power on like a tube, and a bar of light follows the scroll.',
    links: [
      { label: 'Warp', to: '/effects/warp' },
      { label: 'Power on', to: '/effects/power-on' },
      { label: 'Scroll progress', to: '/effects/scroll-progress' },
    ],
  },
  {
    title: 'Selects that fit the page',
    preview: {
      html: `<div class="cyber-grid--2">
  <div class="cyber-field">
    <span class="cyber-field__label">Relay</span>
    <select class="cyber-select cyber-select--picker"><option>Relay 11 <span class="cyber-select__hint">Harbour</span></option></select>
  </div>
  <div class="cyber-field">
    <span class="cyber-field__label">Code</span>
    <input class="cyber-input cyber-input--code cyber-input--magenta" type="text" value="48" maxlength="4" style="--input-cells: 4">
  </div>
</div>`,
    },
    text: 'Native selects whose list has groups, hints and the look of the menus, a field for one-time codes with a cell per digit, and textareas that grow.',
    links: [
      { label: 'Select', to: '/components/inputs#picker' },
      { label: 'One-time code', to: '/components/inputs#code' },
      { label: 'Growing textarea', to: '/components/inputs#grow' },
    ],
  },
  {
    title: 'Tables that keep their head',
    preview: {
      html: `<table class="cyber-table cyber-table--selectable">
  <thead>
    <tr><th></th><th>Relay</th><th>Status</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><input type="checkbox" checked></td>
      <th><details class="cyber-table__toggle" open><summary>relay-04</summary></details></th>
      <td><span class="cyber-badge cyber-badge--green">Active</span></td>
    </tr>
    <tr class="cyber-table__detail"><td colspan="3">Last handshake at 02:14.</td></tr>
    <tr>
      <td><input type="checkbox"></td>
      <th><details class="cyber-table__toggle"><summary>relay-11</summary></details></th>
      <td><span class="cyber-badge cyber-badge--magenta">Dropped</span></td>
    </tr>
    <tr class="cyber-table__detail"><td colspan="3">No answer since 01:52.</td></tr>
  </tbody>
</table>`,
    },
    text: 'The header and the first column stay while the rest scrolls. Rows light up when you tick them and open on a click, and on a phone every row turns into a card.',
    links: [
      { label: 'Fixed header and column', to: '/components/tables#pinned' },
      { label: 'Rows that open', to: '/components/tables#rows' },
      { label: 'Cards on a phone', to: '/components/tables#stacked' },
    ],
  },
  {
    title: 'Less for your script to do',
    preview: {
      html: `<div class="cyber-tabs cyber-tabs--radio">
  <label class="cyber-tab"><input type="radio" name="news-deck" checked> Status</label>
  <div class="cyber-tabs__panel">All subsystems nominal. No line of JavaScript was harmed.</div>
  <label class="cyber-tab"><input type="radio" name="news-deck"> Logs</label>
  <div class="cyber-tabs__panel">Empty</div>
  <label class="cyber-tab"><input type="radio" name="news-deck"> Keys</label>
  <div class="cyber-tabs__panel">Empty</div>
</div>`,
    },
    text: 'Tabs on radio buttons, a navigation menu the browser opens and closes, and tooltips no box can cut off.',
    links: [
      { label: 'Tabs', to: '/components/tabs#radio' },
      { label: 'Nav', to: '/components/nav' },
      { label: 'Tooltip', to: '/components/tooltip#top-layer' },
    ],
  },
];
