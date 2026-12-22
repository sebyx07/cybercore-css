import { icon } from './icon';

/** What the theme builder previews: one small console that puts every lever to work. */
export const THEME_PREVIEW = `<header class="cyber-flex cyber-flex-wrap cyber-items-center cyber-justify-between cyber-gap-sm cyber-mb-lg">
  <div>
    <h1 style="font-size: var(--text-3xl)">Relay <span style="color: var(--color-accent); text-shadow: var(--glow-text-accent)">04</span></h1>
    <p class="cyber-text-secondary">Sector 7 uplink. <a href="#log" style="color: var(--color-link)">Read the log</a></p>
  </div>
  <div class="cyber-flex cyber-flex-wrap cyber-gap-sm">
    <button class="cyber-btn cyber-btn--filled" type="button">${icon('zap')} Deploy</button>
    <button class="cyber-btn" type="button">Trace</button>
    <button class="cyber-btn cyber-btn--magenta" type="button">Purge</button>
  </div>
</header>

<section class="cyber-hud cyber-hud--grid cyber-mb-lg" aria-labelledby="readout">
  <h2 class="cyber-hud__label" id="readout">Readout</h2>
  <div class="cyber-grid--auto-sm">
    <div class="cyber-stat"><span class="cyber-stat__value">99.2%</span><span class="cyber-stat__label">Uptime</span></div>
    <div class="cyber-stat cyber-stat--magenta"><span class="cyber-stat__value">12 ms</span><span class="cyber-stat__label">Latency</span></div>
    <div class="cyber-stat cyber-stat--green"><span class="cyber-stat__value">48</span><span class="cyber-stat__label">Nodes</span></div>
  </div>
</section>

<div class="cyber-grid--auto-md cyber-mb-lg">
  <article class="cyber-card" id="keys">
    <div class="cyber-card__header">
      <span class="cyber-card__icon">${icon('lock', 24)}</span>
      <span class="cyber-card__title">Access</span>
      <span class="cyber-card__badge">Open</span>
    </div>
    <div class="cyber-field">
      <label class="cyber-field__label" for="handle">Handle</label>
      <input class="cyber-input" id="handle" type="text" value="vesper" autocomplete="off">
      <p class="cyber-field__hint">Shown to other runners.</p>
    </div>
    <div class="cyber-field">
      <label class="cyber-field__label" for="gain">Signal gain</label>
      <input class="cyber-range" id="gain" type="range" value="64" style="--range-value: 64%">
    </div>
    <label class="cyber-switch">
      <input type="checkbox" role="switch" checked>
      <span class="cyber-switch__track"></span>
      <span class="cyber-switch__label">Stealth mode</span>
    </label>
  </article>

  <article class="cyber-card">
    <div class="cyber-card__header">
      <span class="cyber-card__icon">${icon('signal', 24)}</span>
      <span class="cyber-card__title">Transfer</span>
    </div>
    <div class="cyber-progress cyber-mb-sm" role="progressbar" aria-label="Uplink" aria-valuenow="72" aria-valuemin="0" aria-valuemax="100"><div class="cyber-progress__bar" style="width: 72%"></div></div>
    <div class="cyber-progress cyber-progress--magenta cyber-mb-md" role="progressbar" aria-label="Heat" aria-valuenow="41" aria-valuemin="0" aria-valuemax="100"><div class="cyber-progress__bar" style="width: 41%"></div></div>
    <div class="cyber-flex cyber-flex-wrap cyber-gap-xs cyber-mb-md">
      <span class="cyber-badge">Live</span>
      <span class="cyber-badge cyber-badge--magenta">Hot</span>
      <span class="cyber-badge cyber-badge--yellow">3 alerts</span>
      <span class="cyber-badge cyber-badge--green">Synced</span>
    </div>
    <div class="cyber-terminal" id="log">
      <div class="cyber-terminal__body">
        <div class="cyber-terminal__line"><span class="cyber-terminal__prompt">$</span><span class="cyber-terminal__command">trace --relay 04</span></div>
        <div class="cyber-terminal__line cyber-terminal__line--success">route clean, 3 hops</div>
      </div>
    </div>
  </article>
</div>

<nav class="cyber-tabs cyber-mb-md" aria-label="Relay">
  <a class="cyber-tab cyber-tab--active" href="#status" aria-current="page">Status</a>
  <a class="cyber-tab" href="#log">Log</a>
  <a class="cyber-tab" href="#keys">Keys</a>
</nav>
<div class="cyber-grid--auto-md" id="status">
  <div class="cyber-alert" role="status"><div class="cyber-alert__body"><p class="cyber-alert__title">Uplink restored</p><p>Traffic is back on the primary route.</p></div></div>
  <div class="cyber-alert cyber-alert--error" role="status"><div class="cyber-alert__body"><p class="cyber-alert__title">Node 12 is down</p><p>No heartbeat for 90 seconds.</p></div></div>
</div>`;
