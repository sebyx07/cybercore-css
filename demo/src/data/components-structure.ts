import { icon } from './icon';

import type { ModuleDoc } from './types';

const drawer: ModuleDoc = {
  slug: 'drawer',
  name: 'Drawer',
  summary:
    'A panel that slides in from the end, the start or the bottom edge, on the native dialog element.',
  behaviour: 'fallback-js',
  thumbnail: `<dialog class="cyber-drawer" open style="position: relative; width: 100%; height: 11rem">
  <div class="cyber-modal__header">
    <span class="cyber-modal__title">Event log</span>
    <span class="cyber-badge cyber-badge--sm cyber-badge--magenta">3 new</span>
  </div>
  <div class="cyber-modal__body">02:14 Trace blocked on relay 04.</div>
</dialog>`,
  examples: [
    {
      id: 'end',
      title: 'End edge',
      description:
        'The parts inside are the modal ones: change `cyber-dialog` to `cyber-drawer` and keep the rest. `command` opens it, the `method="dialog"` form closes it and `closedby="any"` closes it on a click outside, all without script.',
      html: `<button class="cyber-btn" type="button" commandfor="event-log" command="show-modal">Open event log</button>

<dialog class="cyber-drawer" id="event-log" aria-labelledby="event-log-title" closedby="any">
  <form class="cyber-modal__header" method="dialog">
    <h2 class="cyber-modal__title" id="event-log-title">Event log</h2>
    <button class="cyber-modal__close" aria-label="Close"></button>
  </form>
  <div class="cyber-modal__body">
    <div class="cyber-flex cyber-flex-col cyber-gap-sm">
      <div class="cyber-alert cyber-alert--error">
        <div class="cyber-alert__body">
          <p class="cyber-alert__title">02:14 Trace blocked</p>
          <p>Inbound trace from Sector 9 stopped at relay 04.</p>
        </div>
      </div>
      <div class="cyber-alert cyber-alert--warning">
        <div class="cyber-alert__body">
          <p class="cyber-alert__title">01:52 Key expires</p>
          <p>The uplink key for vault 12 expires in 6 hours.</p>
        </div>
      </div>
      <div class="cyber-alert cyber-alert--success">
        <div class="cyber-alert__body">
          <p class="cyber-alert__title">01:30 Backup sealed</p>
          <p>4.2 TB written to cold storage.</p>
        </div>
      </div>
    </div>
  </div>
  <form class="cyber-modal__footer" method="dialog">
    <button class="cyber-btn cyber-btn--ghost cyber-btn--sm">Mark all read</button>
    <button class="cyber-btn cyber-btn--sm">Done</button>
  </form>
</dialog>`,
      js: `// Only for browsers without \`command\` on buttons.
if (!('command' in HTMLButtonElement.prototype)) {
  const dialog = document.querySelector('#event-log');
  const button = document.querySelector('[commandfor="event-log"]');
  button.addEventListener('click', () => dialog.showModal());
}`,
    },
    {
      id: 'edges',
      title: 'Start and bottom',
      description:
        '`cyber-drawer--start` suits navigation, `cyber-drawer--bottom` suits detail on a phone. `--drawer-size` sets the width; `data-theme` on the drawer changes its accent.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-gap-sm">
  <button class="cyber-btn" type="button" commandfor="deck-setup" command="show-modal">Deck setup</button>
  <button class="cyber-btn cyber-btn--magenta" type="button" commandfor="trace-detail" command="show-modal">Trace detail</button>
</div>

<dialog class="cyber-drawer cyber-drawer--start" id="deck-setup" aria-labelledby="deck-setup-title" closedby="any" style="--drawer-size: 22rem">
  <form class="cyber-modal__header" method="dialog">
    <h2 class="cyber-modal__title" id="deck-setup-title">Deck setup</h2>
    <button class="cyber-modal__close" aria-label="Close"></button>
  </form>
  <div class="cyber-modal__body">
    <div class="cyber-field">
      <label class="cyber-field__label" for="deck-name">Deck name</label>
      <input class="cyber-input" id="deck-name" type="text" value="Kestrel-9">
    </div>
    <div class="cyber-field">
      <label class="cyber-field__label" for="deck-route">Default route</label>
      <select class="cyber-select" id="deck-route">
        <option>Relay 04, Sector 7</option>
        <option>Relay 11, Harbour</option>
      </select>
    </div>
  </div>
</dialog>

<dialog class="cyber-drawer cyber-drawer--bottom" id="trace-detail" aria-labelledby="trace-title" closedby="any" data-theme="magenta">
  <form class="cyber-modal__header" method="dialog">
    <h2 class="cyber-modal__title" id="trace-title">Trace 0451</h2>
    <button class="cyber-modal__close" aria-label="Close"></button>
  </form>
  <div class="cyber-modal__body">
    <div class="cyber-grid--3">
      <div class="cyber-stat">
        <div class="cyber-stat__value">14</div>
        <div class="cyber-stat__label">Hops</div>
      </div>
      <div class="cyber-stat">
        <div class="cyber-stat__value">82 ms</div>
        <div class="cyber-stat__label">Round trip</div>
      </div>
      <div class="cyber-stat">
        <div class="cyber-stat__value">3</div>
        <div class="cyber-stat__label">Spoofed nodes</div>
      </div>
    </div>
  </div>
</dialog>`,
      js: `// Only for browsers without \`command\` on buttons.
if (!('command' in HTMLButtonElement.prototype)) {
  for (const id of ['deck-setup', 'trace-detail']) {
    const dialog = document.getElementById(id);
    const button = document.querySelector(\`[commandfor="\${id}"]\`);
    button.addEventListener('click', () => dialog.showModal());
  }
}`,
    },
  ],
  accessibility: [
    'Open it as a modal, with `command="show-modal"` or `showModal()`. Focus moves in, the page behind goes inert, and focus returns to the opener on close.',
    'Name the drawer with `aria-labelledby` pointing at its title.',
    'Keep a visible close button. `closedby="any"` is not in every browser and a click outside is not discoverable.',
    'The slide is an enhancement. Under reduced motion, and in browsers without `@starting-style`, the drawer appears at once.',
    'With Sass, load `components/modal` next to `components/drawer` for the header, body and footer.',
  ],
  aria: [
    { attribute: 'aria-labelledby', on: 'The dialog', why: 'Names it after its title.' },
    {
      attribute: 'aria-label="Close"',
      on: '`cyber-modal__close`',
      why: 'Names the icon-only button.',
    },
  ],
  keyboard: [
    { keys: 'Esc', action: 'Closes the drawer and returns focus to its opener.' },
    { keys: 'Tab', action: 'Moves through the controls inside the drawer.' },
  ],
};

const popover: ModuleDoc = {
  slug: 'popover',
  name: 'Popover',
  summary:
    'A small framed panel on the native popover attribute. It opens beside its button without script.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-popover">
  <h3 class="cyber-popover__title">Relay 04</h3>
  <p>Sector 7. 126 of 128 nodes answer.</p>
</div>`,
  examples: [
    {
      id: 'basic',
      title: 'Popover',
      description:
        'A button with `popovertarget` opens it. The browser closes it on Esc or a click outside, and it flips when there is no room below.',
      html: `<button class="cyber-btn" type="button" popovertarget="relay-info">Relay 04</button>

<div class="cyber-popover" id="relay-info" popover aria-labelledby="relay-info-title" role="group">
  <h3 class="cyber-popover__title" id="relay-info-title">Relay 04</h3>
  <p>Sector 7, rooftop array. 126 of 128 nodes answer, last swept 40 seconds ago.</p>
</div>`,
    },
    {
      id: 'menu',
      title: 'Menu',
      description:
        '`cyber-popover--menu` drops the padding and takes the rows of the dropdown component.',
      html: `<button class="cyber-btn cyber-btn--chrome" type="button" popovertarget="session-actions">Session actions</button>

<div class="cyber-popover cyber-popover--menu" id="session-actions" popover>
  <button class="cyber-dropdown__item" type="button">${icon('copy')} Copy session key</button>
  <button class="cyber-dropdown__item" type="button">${icon('download')} Export trace</button>
  <hr class="cyber-dropdown__divider">
  <button class="cyber-dropdown__item cyber-dropdown__item--danger" type="button">${icon('unlink')} Drop session</button>
</div>`,
    },
    {
      id: 'placement',
      title: 'Placement',
      description:
        'Under the button by default. `--top`, `--start` and `--end` move it. Browsers without anchor positioning open it in the centre of the screen.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-gap-sm">
  <button class="cyber-btn cyber-btn--sm" type="button" popovertarget="heat-top">Top</button>
  <button class="cyber-btn cyber-btn--sm" type="button" popovertarget="heat-end">End</button>
  <button class="cyber-btn cyber-btn--sm" type="button" popovertarget="heat-start">Start</button>
</div>

<div class="cyber-popover cyber-popover--top" id="heat-top" popover>Core at 82 percent of rated load.</div>
<div class="cyber-popover cyber-popover--end" id="heat-end" popover data-theme="amber">Vents open since 02:10.</div>
<div class="cyber-popover cyber-popover--start" id="heat-start" popover data-theme="magenta">Fans at full speed.</div>`,
    },
    {
      id: 'nested',
      title: 'Submenu',
      description:
        'A row with a `popovertarget` of its own opens a second popover. The browser keeps the first one open for as long as the second one is, and Esc closes them one by one.',
      html: `<button class="cyber-btn cyber-btn--chrome" type="button" popovertarget="node-actions">Node actions</button>

<div class="cyber-popover cyber-popover--menu" id="node-actions" popover>
  <button class="cyber-dropdown__item" type="button">Restart</button>
  <button class="cyber-dropdown__item" type="button" popovertarget="node-move">Move to another sector</button>
  <div class="cyber-popover cyber-popover--menu cyber-popover--end" id="node-move" popover>
    <button class="cyber-dropdown__item" type="button">Sector 7</button>
    <button class="cyber-dropdown__item" type="button">Harbour</button>
  </div>
</div>`,
    },
  ],
  accessibility: [
    'Open it with `popovertarget` on a real `<button>`. The browser then exposes the expanded state, and Tab moves from the button to the first control in the popover, if it has one.',
    'A popover is not modal: the page behind stays usable. For a decision that must be made, use a dialog.',
    'Put it right after its button in the markup. Browsers without `popover` show it there as a static panel.',
    'A list of plain buttons needs no menu role. `role="menu"` promises arrow keys, which need script.',
    'To open it on hover and focus as well, add `popover="hint"` and point `interestfor` of the button at it. Browsers without `interestfor` do not, so nothing may depend on it.',
  ],
  aria: [
    {
      attribute: 'aria-labelledby',
      on: 'A popover with a title, together with `role="group"`',
      why: 'Names the panel.',
    },
  ],
  keyboard: [
    { keys: 'Enter or Space', action: 'On the button, opens or closes the popover.' },
    { keys: 'Tab', action: 'Moves from the button to the first control in the open popover.' },
    { keys: 'Esc', action: 'Closes it and returns focus to the button.' },
  ],
};

const command: ModuleDoc = {
  slug: 'command',
  name: 'Command palette',
  summary:
    'A search row, grouped results and key hints on the dialog surface, with an empty state in CSS.',
  behaviour: 'needs-js',
  thumbnail: `<div class="cyber-command">
  <div class="cyber-command__search"><span class="cyber-command__input"></span></div>
  <div class="cyber-command__list">
    <div class="cyber-command__item" aria-selected="true">${icon('terminal')} Open relay 04</div>
    <div class="cyber-command__item">${icon('shield')} Rotate keys</div>
  </div>
</div>`,
  examples: [
    {
      id: 'basic',
      title: 'Command palette',
      description:
        'The script filters by setting `hidden` on items and moves `aria-selected`. CSS hides a group with no visible item and shows the empty state when nothing is left.',
      html: `<button class="cyber-btn" type="button" id="palette-open">Open command palette</button>

<dialog class="cyber-dialog cyber-command" id="palette" aria-label="Command palette" closedby="any">
  <div class="cyber-command__search">
    <input class="cyber-command__input" type="text" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list" aria-label="Search commands" placeholder="Search commands" autocomplete="off" spellcheck="false">
    <button class="cyber-modal__close" type="button" aria-label="Close"></button>
  </div>
  <div class="cyber-command__list" id="palette-list" role="listbox" aria-label="Commands">
    <div class="cyber-command__group" role="group" aria-labelledby="palette-relays">
      <div class="cyber-command__heading" id="palette-relays">Relays</div>
      <div class="cyber-command__item" role="option" id="palette-1" aria-selected="false">${icon('terminal')} Open relay 04 <span class="cyber-command__hint">Sector 7</span></div>
      <div class="cyber-command__item" role="option" id="palette-2" aria-selected="false">${icon('signal')} Sweep all nodes <span class="cyber-command__hint">128 nodes</span></div>
    </div>
    <div class="cyber-command__group" role="group" aria-labelledby="palette-security">
      <div class="cyber-command__heading" id="palette-security">Security</div>
      <div class="cyber-command__item" role="option" id="palette-3" aria-selected="false">${icon('key')} Rotate uplink keys <span class="cyber-command__hint">Vault 12</span></div>
      <div class="cyber-command__item" role="option" id="palette-4" aria-selected="false">${icon('lock')} Lock the deck <span class="cyber-command__hint">Ctrl L</span></div>
      <div class="cyber-command__item" role="option" id="palette-5" aria-disabled="true" aria-selected="false">${icon('fingerprint')} Enrol fingerprint <span class="cyber-command__hint">No reader</span></div>
    </div>
  </div>
  <p class="cyber-command__empty">No command matches. Try a relay number or "keys".</p>
  <div class="cyber-command__footer">
    <span><kbd class="cyber-kbd">↑</kbd> <kbd class="cyber-kbd">↓</kbd> move</span>
    <span><kbd class="cyber-kbd">Enter</kbd> run</span>
    <span><kbd class="cyber-kbd">Esc</kbd> close</span>
    <span class="cyber-command__hint" role="status"></span>
  </div>
</dialog>`,
      js: `const palette = document.querySelector('#palette');
const input = palette.querySelector('input');
const items = [...palette.querySelectorAll('[role="option"]')];
const status = palette.querySelector('[role="status"]');
const visible = () => items.filter((item) => !item.hidden);
const enabled = () => visible().filter((item) => item.ariaDisabled !== 'true');

function select(item) {
  items.forEach((other) => other.setAttribute('aria-selected', String(other === item)));
  if (item) input.setAttribute('aria-activedescendant', item.id);
  else input.removeAttribute('aria-activedescendant');
  item?.scrollIntoView({ block: 'nearest' });
}

function filter() {
  const query = input.value.trim().toLowerCase();
  items.forEach((item) => (item.hidden = !item.textContent.toLowerCase().includes(query)));
  status.textContent = \`\${visible().length} found\`;
  input.setAttribute('aria-expanded', String(visible().length > 0));
  select(enabled()[0]);
}

const opener = document.querySelector('#palette-open');

// A held Enter key clicks again and again.
opener.addEventListener('keydown', (event) => {
  if (event.repeat) event.preventDefault();
});

opener.addEventListener('click', () => {
  input.value = '';
  palette.showModal();
  filter();
});

input.addEventListener('input', filter);

input.addEventListener('keydown', (event) => {
  // Enter and the arrows belong to the input method while it composes. Safari says so with 229.
  if (event.isComposing || event.keyCode === 229) return;
  const list = enabled();
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  const index = list.findIndex((item) => item.ariaSelected === 'true');
  if (step && list.length) {
    event.preventDefault();
    select(list[(index + step + list.length) % list.length]);
  }
  if (event.key === 'Enter' && list[index]) {
    // Focus goes back to the button that opened the palette: this Enter must not press it.
    event.preventDefault();
    // Still the Enter that opened the palette
    if (event.repeat) return;
    // Run the command here.
    palette.close(list[index].id);
  }
});

palette.querySelector('.cyber-modal__close').addEventListener('click', () => palette.close());

const listbox = palette.querySelector('[role="listbox"]');

// The focus stays in the input, also after a click on a disabled option.
listbox.addEventListener('mousedown', (event) => event.preventDefault());

listbox.addEventListener('click', (event) => {
  const item = event.target.closest('[role="option"]');
  if (item && enabled().includes(item)) palette.close(item.id);
});`,
    },
  ],
  accessibility: [
    'This is the combobox pattern: focus stays in the input, and `aria-activedescendant` names the active option.',
    'The active option carries a bar and a chevron as well as a tint, so it reads without colour.',
    'Write the number of results into a `role="status"` element. The empty message alone is not announced.',
    'Give the input an `aria-label`. A placeholder is not a name.',
    'The shortcut that opens the palette needs a visible button too, and so does closing it: a touch screen has no Esc.',
  ],
  aria: [
    {
      attribute: 'role="combobox"` + `aria-expanded="true"` + `aria-controls',
      on: 'The input',
      why: 'Ties the field to its list of results.',
    },
    {
      attribute: 'aria-activedescendant',
      on: 'The input',
      why: 'Holds the id of the active option, moved by the script.',
    },
    {
      attribute: 'role="listbox"` + `role="option"',
      on: '`cyber-command__list` and `cyber-command__item`',
      why: 'Announces results as a list to choose from.',
    },
    {
      attribute: 'aria-selected="true"',
      on: 'The active option',
      why: 'Announces and styles it.',
    },
  ],
  keyboard: [
    { keys: 'Down and Up', action: 'Move the active option and wrap at the ends.' },
    { keys: 'Enter', action: 'Runs the active command.' },
    { keys: 'Esc', action: 'Closes the palette.' },
  ],
};

const stepper: ModuleDoc = {
  slug: 'stepper',
  name: 'Stepper',
  summary:
    'Progress through an ordered list of steps, driven by one aria-current attribute. Stacks when narrow.',
  behaviour: 'no-js',
  thumbnail: `<ol class="cyber-stepper cyber-stepper--vertical" role="list">
  <li class="cyber-stepper__step"><span class="cyber-stepper__title">Scan</span>128 nodes found</li>
  <li class="cyber-stepper__step" aria-current="step"><span class="cyber-stepper__title">Pair</span>Enter the uplink key</li>
</ol>`,
  examples: [
    {
      id: 'horizontal',
      title: 'Horizontal',
      description:
        'Mark the current step with `aria-current="step"`. Every step before it turns to done by itself. Under 36rem of width the list stacks.',
      html: `<ol class="cyber-stepper" role="list" aria-label="Relay setup">
  <li class="cyber-stepper__step">
    <span class="cyber-stepper__title">Scan <span class="cyber-sr-only">(done)</span></span>
    <span class="cyber-stepper__text">128 nodes found</span>
  </li>
  <li class="cyber-stepper__step">
    <span class="cyber-stepper__title">Verify <span class="cyber-sr-only">(done)</span></span>
    <span class="cyber-stepper__text">Signatures match</span>
  </li>
  <li class="cyber-stepper__step" aria-current="step">
    <span class="cyber-stepper__title">Pair</span>
    <span class="cyber-stepper__text">Enter the uplink key</span>
  </li>
  <li class="cyber-stepper__step">
    <span class="cyber-stepper__title">Go live</span>
    <span class="cyber-stepper__text">Traffic moves to relay 04</span>
  </li>
</ol>`,
    },
    {
      id: 'vertical',
      title: 'Vertical, with a failed step',
      description:
        '`cyber-stepper__step--error` marks a step that failed. `cyber-stepper__step--done` marks one as done when no step is current.',
      html: `<ol class="cyber-stepper cyber-stepper--vertical" role="list" aria-label="Firmware rollout">
  <li class="cyber-stepper__step cyber-stepper__step--done">
    <span class="cyber-stepper__title">Download <span class="cyber-sr-only">(done)</span></span>
    <span class="cyber-stepper__text">Build 2077.4, 312 MB</span>
  </li>
  <li class="cyber-stepper__step cyber-stepper__step--error">
    <span class="cyber-stepper__title">Verify signature <span class="cyber-sr-only">(failed)</span></span>
    <span class="cyber-stepper__text">Checksum does not match. Download the build again.</span>
  </li>
  <li class="cyber-stepper__step">
    <span class="cyber-stepper__title">Flash</span>
    <span class="cyber-stepper__text">Takes the deck offline for 40 seconds</span>
  </li>
</ol>`,
    },
  ],
  accessibility: [
    'Use an ordered list: the order is the meaning. `role="list"` keeps the list semantics that Safari drops with the bullets.',
    'Name the list with `aria-label`.',
    'The tick and the warning sign are drawn in CSS and not announced. Add "(done)" or "(failed)" in a `cyber-sr-only` span.',
    'A step the user can go back to holds a link or a button in its title.',
  ],
  aria: [
    {
      attribute: 'aria-current="step"',
      on: 'The current step',
      why: 'Announces and styles it, and draws the steps before it as done.',
    },
    { attribute: 'aria-label', on: 'The list', why: 'Names the process.' },
  ],
};

const sidebar: ModuleDoc = {
  slug: 'sidebar',
  name: 'Sidebar',
  summary:
    'Application navigation with sections, nested groups on native details, badges and an icon-only rail.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-sidebar">
  <div class="cyber-sidebar__link" aria-current="page">${icon('chart-line', 20)}<span class="cyber-sidebar__label">Overview</span></div>
  <div class="cyber-sidebar__link">${icon('signal', 20)}<span class="cyber-sidebar__label">Relays</span><span class="cyber-sidebar__badge">12</span></div>
  <div class="cyber-sidebar__link">${icon('shield', 20)}<span class="cyber-sidebar__label">Security</span></div>
</div>`,
  examples: [
    {
      id: 'basic',
      title: 'Sections, groups and badges',
      description:
        'A nested group is a `<details>`: open it with `open` when it holds the current page.',
      html: `<nav class="cyber-sidebar" aria-label="Console">
  <h3 class="cyber-sidebar__heading" id="nav-ops">Operations</h3>
  <ul class="cyber-sidebar__list" aria-labelledby="nav-ops">
    <li><a class="cyber-sidebar__link" href="#basic">${icon('chart-line', 20)}<span class="cyber-sidebar__label">Overview</span></a></li>
    <li>
      <details class="cyber-sidebar__group" open>
        <summary class="cyber-sidebar__link">${icon('signal', 20)}<span class="cyber-sidebar__label">Relays</span></summary>
        <ul class="cyber-sidebar__list">
          <li><a class="cyber-sidebar__link" href="#basic" aria-current="page"><span class="cyber-sidebar__label">Sector 7</span></a></li>
          <li><a class="cyber-sidebar__link" href="#basic"><span class="cyber-sidebar__label">Harbour</span></a></li>
          <li><a class="cyber-sidebar__link" href="#basic"><span class="cyber-sidebar__label">Orbital</span></a></li>
        </ul>
      </details>
    </li>
    <li><a class="cyber-sidebar__link" href="#basic">${icon('bell', 20)}<span class="cyber-sidebar__label">Incidents</span><span class="cyber-sidebar__badge">3<span class="cyber-sr-only"> open</span></span></a></li>
  </ul>
  <h3 class="cyber-sidebar__heading" id="nav-deck">Deck</h3>
  <ul class="cyber-sidebar__list" aria-labelledby="nav-deck">
    <li><a class="cyber-sidebar__link" href="#basic">${icon('key', 20)}<span class="cyber-sidebar__label">Keys</span></a></li>
    <li><a class="cyber-sidebar__link" href="#basic">${icon('settings', 20)}<span class="cyber-sidebar__label">Settings</span></a></li>
  </ul>
</nav>`,
    },
    {
      id: 'compact',
      title: 'Icon rail',
      description:
        '`cyber-sidebar--compact` keeps the same markup. A label shows beside its icon on hover and focus, a group opens beside the rail and a badge becomes a lit corner.',
      html: `<nav class="cyber-sidebar cyber-sidebar--compact" aria-label="Console rail">
  <ul class="cyber-sidebar__list">
    <li><a class="cyber-sidebar__link" href="#compact" aria-current="page">${icon('chart-line', 20)}<span class="cyber-sidebar__label">Overview</span></a></li>
    <li>
      <details class="cyber-sidebar__group">
        <summary class="cyber-sidebar__link">${icon('signal', 20)}<span class="cyber-sidebar__label">Relays</span></summary>
        <ul class="cyber-sidebar__list">
          <li><a class="cyber-sidebar__link" href="#compact"><span class="cyber-sidebar__label">Sector 7</span></a></li>
          <li><a class="cyber-sidebar__link" href="#compact"><span class="cyber-sidebar__label">Harbour</span></a></li>
        </ul>
      </details>
    </li>
    <li><a class="cyber-sidebar__link" href="#compact">${icon('bell', 20)}<span class="cyber-sidebar__label">Incidents</span><span class="cyber-sidebar__badge">3<span class="cyber-sr-only"> open</span></span></a></li>
    <li><a class="cyber-sidebar__link" href="#compact">${icon('settings', 20)}<span class="cyber-sidebar__label">Settings</span></a></li>
  </ul>
</nav>`,
    },
  ],
  accessibility: [
    'Use `<nav>` with an `aria-label` that differs from the other landmarks on the page.',
    'Keep the label text in the rail. It is moved out of sight, not removed, so every icon keeps its name.',
    'A bare count says little: add a `cyber-sr-only` word, as in "3 open".',
    'Do not put a compact rail in a scrolling box. The box would clip the labels.',
  ],
  aria: [
    { attribute: 'aria-label', on: '`<nav>`', why: 'Names the landmark.' },
    {
      attribute: 'aria-current="page"',
      on: 'The current link',
      why: 'Announces and styles the current page.',
    },
    { attribute: 'aria-labelledby', on: 'Each list', why: 'Names it after its section heading.' },
  ],
  keyboard: [
    { keys: 'Tab', action: 'Moves through links and groups.' },
    { keys: 'Enter or Space', action: 'On a group, opens or closes it.' },
  ],
};

const toolbar: ModuleDoc = {
  slug: 'toolbar',
  name: 'Toolbar',
  summary:
    'Grouped controls on one framed bar. Groups wrap whole onto the next row when it is narrow.',
  behaviour: 'needs-js',
  thumbnail: `<div class="cyber-toolbar">
  <div class="cyber-toolbar__group">
    <span class="cyber-toolbar__button">${icon('undo')}</span>
    <span class="cyber-toolbar__button">${icon('redo')}</span>
  </div>
  <div class="cyber-toolbar__group">
    <span class="cyber-toolbar__button" aria-pressed="true">Live</span>
    <span class="cyber-toolbar__button">Paused</span>
  </div>
</div>`,
  examples: [
    {
      id: 'basic',
      title: 'Toolbar',
      description:
        'The bar styles its own `cyber-toolbar__button`; any other control fits in a group too. The script adds the toggles and the arrow keys that `role="toolbar"` promises.',
      html: `<div class="cyber-toolbar" id="trace-tools" role="toolbar" aria-label="Trace tools">
  <div class="cyber-toolbar__group" role="group" aria-label="History">
    <button class="cyber-toolbar__button" type="button" aria-label="Undo">${icon('undo')}</button>
    <button class="cyber-toolbar__button" type="button" aria-label="Redo" tabindex="-1">${icon('redo')}</button>
  </div>
  <div class="cyber-toolbar__group" role="group" aria-label="Layers">
    <button class="cyber-toolbar__button" type="button" aria-pressed="true" tabindex="-1">${icon('signal')} Signal</button>
    <button class="cyber-toolbar__button" type="button" aria-pressed="false" tabindex="-1">${icon('bug')} Faults</button>
    <button class="cyber-toolbar__button" type="button" aria-pressed="false" tabindex="-1">${icon('globe')} Routes</button>
  </div>
  <div class="cyber-toolbar__group cyber-toolbar__group--end">
    <button class="cyber-toolbar__button" type="button" tabindex="-1">${icon('download')} Export</button>
  </div>
</div>`,
      js: `const toolbar = document.querySelector('#trace-tools');
const controls = [...toolbar.querySelectorAll('button')];

toolbar.addEventListener('click', (event) => {
  const toggle = event.target.closest('[aria-pressed]');
  toggle?.setAttribute('aria-pressed', String(toggle.ariaPressed !== 'true'));
});

// One Tab stop; arrow keys move inside the bar.
toolbar.addEventListener('keydown', (event) => {
  // In a right-to-left page the next control is on the left.
  const forward = getComputedStyle(toolbar).direction === 'rtl' ? -1 : 1;
  const step = { ArrowRight: forward, ArrowLeft: -forward }[event.key];
  if (!step) return;
  const index = controls.indexOf(document.activeElement) + step;
  const next = controls[(index + controls.length) % controls.length];
  controls.forEach((control) => (control.tabIndex = control === next ? 0 : -1));
  next.focus();
});`,
    },
  ],
  accessibility: [
    'Use `role="toolbar"` only together with the arrow-key script. Without it, leave the role off and let every control be a Tab stop.',
    'Name the toolbar and each group with `aria-label`.',
    'A toggle is a `<button>` with `aria-pressed`. An icon-only button needs an `aria-label`.',
  ],
  aria: [
    {
      attribute: 'role="toolbar"` + `aria-label',
      on: '`cyber-toolbar`',
      why: 'Groups the controls into one Tab stop with a name.',
    },
    {
      attribute: 'role="group"` + `aria-label',
      on: '`cyber-toolbar__group`',
      why: 'Names related controls.',
    },
    {
      attribute: 'aria-pressed',
      on: 'Toggle buttons',
      why: 'Announces and styles on and off.',
    },
  ],
  keyboard: [
    { keys: 'Tab', action: 'Enters and leaves the toolbar.' },
    { keys: 'Left and Right', action: 'Move between controls and wrap at the ends.' },
  ],
};

const segmented: ModuleDoc = {
  slug: 'segmented',
  name: 'Segmented control',
  summary: 'One choice out of a few, side by side. Radio inputs need no script; buttons work too.',
  behaviour: 'no-js',
  examples: [
    {
      id: 'radio',
      title: 'Radio group',
      description:
        'A `<fieldset>` of radios. It submits with a form and the arrow keys are native.',
      html: `<fieldset class="cyber-segmented">
  <legend class="cyber-sr-only">Time range</legend>
  <label class="cyber-segmented__option"><input type="radio" name="range" value="1h"> 1 h</label>
  <label class="cyber-segmented__option"><input type="radio" name="range" value="24h" checked> 24 h</label>
  <label class="cyber-segmented__option"><input type="radio" name="range" value="7d"> 7 d</label>
</fieldset>`,
    },
    {
      id: 'buttons',
      title: 'Buttons',
      description:
        'For a switch that acts at once, such as a view mode. The page moves `aria-pressed`.',
      html: `<div class="cyber-segmented" id="view-mode" role="group" aria-label="Node view" data-theme="amber">
  <button class="cyber-segmented__option" type="button" aria-pressed="true">${icon('globe')} Map</button>
  <button class="cyber-segmented__option" type="button" aria-pressed="false">${icon('table')} Table</button>
  <button class="cyber-segmented__option" type="button" aria-pressed="false" disabled>${icon('git-branch')} Graph</button>
</div>`,
      js: `const options = document.querySelectorAll('#view-mode button');

options.forEach((option) => {
  option.addEventListener('click', () => {
    options.forEach((other) => other.setAttribute('aria-pressed', String(other === option)));
  });
});`,
    },
  ],
  accessibility: [
    'Use the radio form for a value and the button form for an immediate change of view.',
    'The `<legend>` names the group. Hide it with `cyber-sr-only` when the page already says it.',
    'The chosen option is a solid plate with dark text, so it differs in lightness and not in hue alone.',
    'Two to five short options. For more, use a select.',
  ],
  aria: [
    {
      attribute: 'role="group"` + `aria-label',
      on: 'The button form',
      why: 'What `<fieldset>` and `<legend>` give the radio form.',
    },
    { attribute: 'aria-pressed', on: 'Each button', why: 'Announces and styles the choice.' },
  ],
  keyboard: [
    { keys: 'Tab', action: 'Radio form: enters at the chosen option. Button form: next button.' },
    { keys: 'Arrow keys', action: 'Radio form: move and choose.' },
  ],
};

const app: ModuleDoc = {
  slug: 'app',
  name: 'App shell',
  summary:
    'Header, sidebar, main, aside and footer on a grid that follows its own width, with a menu that needs no script.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-app" style="min-height: 0">
  <div class="cyber-app__header" style="--app-header: 3rem"><span class="cyber-nav__brand">Nyx</span></div>
  <div class="cyber-app__body"><div class="cyber-app__main">Relay 04 online</div></div>
  <div class="cyber-app__footer">Sector 7 <span>82 ms</span></div>
</div>`,
  examples: [
    {
      id: 'shell',
      title: 'Application shell',
      description:
        'Three columns from 64rem, two from 48rem, one below. On one column the sidebar becomes a popover that the header button opens. The shell fills the screen; here `min-height` keeps it inside the page.',
      html: `<div class="cyber-app" style="min-height: 30rem">
  <header class="cyber-app__header">
    <button class="cyber-app__toggle" type="button" popovertarget="app-nav" aria-label="Menu"></button>
    <a class="cyber-nav__brand" href="#shell">Nyx</a>
    <span class="cyber-status" style="margin-inline-start: auto"><span class="cyber-status__dot"></span>Online</span>
  </header>
  <div class="cyber-app__body">
    <div class="cyber-app__sidebar" id="app-nav" popover>
      <nav class="cyber-sidebar" aria-label="App">
        <ul class="cyber-sidebar__list">
          <li><a class="cyber-sidebar__link" href="#shell" aria-current="page">${icon('chart-line', 20)}<span class="cyber-sidebar__label">Overview</span></a></li>
          <li><a class="cyber-sidebar__link" href="#shell">${icon('signal', 20)}<span class="cyber-sidebar__label">Relays</span><span class="cyber-sidebar__badge">12</span></a></li>
          <li><a class="cyber-sidebar__link" href="#shell">${icon('shield', 20)}<span class="cyber-sidebar__label">Security</span></a></li>
        </ul>
      </nav>
    </div>
    <div class="cyber-app__main">
      <section class="cyber-hud" aria-labelledby="app-relay">
        <h3 class="cyber-hud__label" id="app-relay">Relay 04</h3>
        <p>126 of 128 nodes answer. The last sweep finished 40 seconds ago.</p>
        <hr class="cyber-divider">
        <div class="cyber-progress" role="progressbar" aria-label="Load" aria-valuenow="82" aria-valuemin="0" aria-valuemax="100"><div class="cyber-progress__bar" style="width: 82%"></div></div>
      </section>
    </div>
    <aside class="cyber-app__aside" aria-label="Readouts">
      <div class="cyber-stat cyber-stat--start">
        <div class="cyber-stat__value">82 ms</div>
        <div class="cyber-stat__label">Round trip</div>
      </div>
    </aside>
  </div>
  <footer class="cyber-app__footer"><span>Sector 7</span><span>Build 2077.4</span></footer>
</div>`,
    },
  ],
  accessibility: [
    'On a real page the middle column is `<main class="cyber-app__main">`. The example uses a `<div>` because this page already has a main landmark.',
    'The menu button needs an `aria-label`. `popovertarget` exposes its expanded state.',
    'Put a "Skip to content" link before the header.',
    'The header is sticky. Set `scroll-padding-top` on `html` to its height, so it does not cover focused elements.',
    'Leave out what you do not need: sidebar, aside and footer are optional.',
  ],
  aria: [
    {
      attribute: 'aria-label',
      on: '`cyber-app__toggle`, the `<nav>` and the `<aside>`',
      why: 'Names the icon-only button and the landmarks.',
    },
  ],
  keyboard: [
    { keys: 'Enter or Space', action: 'On the menu button, opens the sidebar.' },
    { keys: 'Esc', action: 'Closes it and returns focus to the button.' },
  ],
};

export const STRUCTURE_DOCS: ModuleDoc[] = [
  drawer,
  popover,
  command,
  stepper,
  sidebar,
  toolbar,
  segmented,
  app,
];
