import { CREW } from './components-content';
import { icon } from './icon';

import type { ModuleDoc } from './types';

/** A line on its area, for `cyber-stat__chart`. Values run from 0 to 24, bottom to top. */
function sparkline(label: string, values: number[]): string {
  const step = 100 / (values.length - 1);
  const line = values.map((value, i) => `${Math.round(i * step)},${24 - value}`).join(' ');
  return `<svg viewBox="0 0 100 24" preserveAspectRatio="none" role="img" aria-label="${label}"><polygon points="0,24 ${line} 100,24"/><polyline points="${line}"/></svg>`;
}

const stat: ModuleDoc = {
  slug: 'stat',
  name: 'Stat',
  summary:
    'Telemetry tiles: a label, a big value with its unit, the change since last time, and room for a sparkline or a meter.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-stat cyber-stat--tile">
  <div class="cyber-stat__label">Throughput ${icon('trending')}</div>
  <div class="cyber-stat__value">4.82 <span class="cyber-stat__unit">TB/s</span></div>
  <div class="cyber-stat__delta cyber-stat__delta--up">Up 12%</div>
  <div class="cyber-stat__chart">${sparkline('Rising through the night', [4, 6, 5, 9, 8, 13, 12, 18, 16, 22])}</div>
</div>`,
  examples: [
    {
      id: 'tiles',
      title: 'Telemetry tiles',
      description:
        '`cyber-stat--tile` puts a readout on a plate. `cyber-stat-group` lays tiles out in as many columns as its own box has room for, 13rem each; `--stat-min` changes that.',
      html: `<dl class="cyber-stat-group">
  <div class="cyber-stat cyber-stat--tile">
    <dt class="cyber-stat__label">Throughput ${icon('trending')}</dt>
    <dd class="cyber-stat__value">4.82 <span class="cyber-stat__unit">TB/s</span></dd>
    <dd class="cyber-stat__delta cyber-stat__delta--up">Up 12%</dd>
    <dd class="cyber-stat__chart">${sparkline('Rising through the night', [4, 6, 5, 9, 8, 13, 12, 18, 16, 22])}</dd>
  </div>
  <div class="cyber-stat cyber-stat--tile cyber-stat--green">
    <dt class="cyber-stat__label">Nodes online ${icon('server')}</dt>
    <dd class="cyber-stat__value">1,204</dd>
    <dd class="cyber-stat__delta">Unchanged</dd>
    <dd class="cyber-stat__chart">${sparkline('Steady all night', [14, 15, 14, 15, 15, 14, 15, 15, 14, 15])}</dd>
  </div>
  <div class="cyber-stat cyber-stat--tile cyber-stat--magenta">
    <dt class="cyber-stat__label">Intrusions ${icon('shield-x')}</dt>
    <dd class="cyber-stat__value">37</dd>
    <dd class="cyber-stat__delta cyber-stat__delta--up cyber-stat__delta--bad">Up 9 since 02:00</dd>
    <dd class="cyber-stat__chart">${sparkline('Two bursts, the second one larger', [2, 2, 9, 4, 2, 3, 3, 14, 21, 17])}</dd>
  </div>
</dl>`,
    },
    {
      id: 'direction',
      title: 'When down is good',
      description:
        'Up is green and down is red until you say otherwise. `cyber-stat__delta--good` and `--bad` set the colour, the arrow keeps the direction.',
      html: `<dl class="cyber-stat-group">
  <div class="cyber-stat cyber-stat--tile">
    <dt class="cyber-stat__label">Median hop</dt>
    <dd class="cyber-stat__value">18 <span class="cyber-stat__unit">ms</span></dd>
    <dd class="cyber-stat__delta cyber-stat__delta--down cyber-stat__delta--good">Down 6 ms</dd>
  </div>
  <div class="cyber-stat cyber-stat--tile">
    <dt class="cyber-stat__label">Dropped packets</dt>
    <dd class="cyber-stat__value">231</dd>
    <dd class="cyber-stat__delta cyber-stat__delta--up cyber-stat__delta--bad">Up 57 today</dd>
  </div>
</dl>`,
    },
    {
      id: 'meter',
      title: 'With a meter',
      description: 'The slot takes any component that fills its width: a meter, a progress bar.',
      html: `<div class="cyber-stat-group">
  <div class="cyber-stat cyber-stat--tile cyber-stat--yellow">
    <div class="cyber-stat__label" id="stat-vault">Vault ${icon('database')}</div>
    <div class="cyber-stat__value">712 <span class="cyber-stat__unit">of 900 GB</span></div>
    <div class="cyber-stat__chart"><meter class="cyber-meter cyber-meter--sm" min="0" max="900" high="700" optimum="0" value="712" aria-labelledby="stat-vault">712 of 900 GB</meter></div>
  </div>
  <div class="cyber-stat cyber-stat--tile">
    <div class="cyber-stat__label" id="stat-copy">Ledger copy ${icon('download')}</div>
    <div class="cyber-stat__value">46<span class="cyber-stat__unit">%</span></div>
    <div class="cyber-stat__chart"><div class="cyber-progress" role="progressbar" aria-labelledby="stat-copy" aria-valuenow="46" aria-valuemin="0" aria-valuemax="100" style="--progress-value: 46%"><div class="cyber-progress__bar"></div></div></div>
  </div>
</div>`,
    },
    {
      id: 'readout',
      title: 'Bare readouts, three sizes',
      description:
        'Without `--tile` it is the plain readout for a card or a HUD frame. `--sm` and `--lg` work on tiles too.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-items-end cyber-gap-lg">
  <div class="cyber-stat cyber-stat--start cyber-stat--sm">
    <div class="cyber-stat__value">03:12</div>
    <div class="cyber-stat__label">Last ping</div>
  </div>
  <div class="cyber-stat cyber-stat--start">
    <div class="cyber-stat__value">99.2<span class="cyber-stat__unit">%</span></div>
    <div class="cyber-stat__label">Uptime</div>
  </div>
  <div class="cyber-stat cyber-stat--start cyber-stat--lg cyber-stat--yellow">
    <div class="cyber-stat__value">€$ 48,000</div>
    <div class="cyber-stat__label">Bounty</div>
  </div>
</div>`,
    },
  ],
  accessibility: [
    'A group of figures is a `<dl>`: `<dt>` names the figure, each `<dd>` belongs to it. For a single one, plain `<div>`s in the same order read well.',
    'Write the change in words, "Down 6 ms". The arrow shows the direction, the colour only says whether that is good.',
    'A sparkline is an image: `role="img"` and an `aria-label` that says what it shows, "Two bursts, the second one larger". Use `aria-hidden="true"` when the text already says it.',
    'Name a meter in the slot with `aria-labelledby` and the id of the label.',
  ],
  aria: [
    {
      attribute: 'role="img"` + `aria-label',
      on: 'The `<svg>` in `cyber-stat__chart`',
      why: 'Says the trend in words.',
    },
    {
      attribute: 'aria-labelledby',
      on: 'A meter or progress bar in the slot',
      why: 'Gives it the name of its tile.',
    },
  ],
};

const gauge: ModuleDoc = {
  slug: 'gauge',
  name: 'Gauge',
  summary:
    'A radial dial drawn from one number: lit cells, a scale with ticks, and zones where it turns to warning and danger.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-gauge" role="meter" aria-label="Core temperature" aria-valuenow="72" aria-valuemin="0" aria-valuemax="100" aria-valuetext="72 percent" style="--gauge-value: 72">
  <span class="cyber-gauge__value">72<span class="cyber-gauge__unit">%</span></span>
  <span class="cyber-gauge__label">Core</span>
</div>`,
  examples: [
    {
      id: 'dials',
      title: 'Three arcs',
      description:
        'Set `--gauge-value` from 0 to 100. The dial covers three quarters of a circle, `cyber-gauge--half` and `cyber-gauge--full` the other two. When the value changes, the dial sweeps to it.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-items-end cyber-gap-lg">
  <div class="cyber-gauge" role="meter" aria-label="Link quality" aria-valuenow="72" aria-valuemin="0" aria-valuemax="100" aria-valuetext="72 percent" style="--gauge-value: 72">
    <span class="cyber-gauge__value">72<span class="cyber-gauge__unit">%</span></span>
    <span class="cyber-gauge__label">Link quality</span>
  </div>
  <div class="cyber-gauge cyber-gauge--half cyber-gauge--green" role="meter" aria-label="Shield charge" aria-valuenow="85" aria-valuemin="0" aria-valuemax="100" aria-valuetext="85 percent" style="--gauge-value: 85">
    <span class="cyber-gauge__value">85<span class="cyber-gauge__unit">%</span></span>
    <span class="cyber-gauge__label">Shield</span>
  </div>
  <div class="cyber-gauge cyber-gauge--full cyber-gauge--magenta" role="meter" aria-label="Trace progress" aria-valuenow="40" aria-valuemin="0" aria-valuemax="100" aria-valuetext="40 percent" style="--gauge-value: 40">
    <span class="cyber-gauge__value">40<span class="cyber-gauge__unit">%</span></span>
    <span class="cyber-gauge__label">Traced</span>
  </div>
</div>`,
    },
    {
      id: 'zones',
      title: 'Warning and danger zones',
      description:
        '`--gauge-warning` and `--gauge-danger` mark where the zones begin. The scale shows them all the time, a cell takes the colour of its zone when it lights up.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-gap-lg">
  <div class="cyber-gauge" role="meter" aria-label="Coolant" aria-valuenow="48" aria-valuemin="0" aria-valuemax="100" aria-valuetext="48 degrees, normal" style="--gauge-value: 48; --gauge-warning: 60; --gauge-danger: 80">
    <span class="cyber-gauge__value">48<span class="cyber-gauge__unit">°C</span></span>
    <span class="cyber-gauge__label">Normal</span>
  </div>
  <div class="cyber-gauge" role="meter" aria-label="Core" aria-valuenow="91" aria-valuemin="0" aria-valuemax="100" aria-valuetext="91 degrees, critical" style="--gauge-value: 91; --gauge-warning: 60; --gauge-danger: 80">
    <span class="cyber-gauge__value">91<span class="cyber-gauge__unit">°C</span></span>
    <span class="cyber-gauge__label">Critical</span>
  </div>
</div>`,
    },
    {
      id: 'native',
      title: 'On a native meter',
      description:
        'A visually hidden `<meter>` carries the value, the dial only draws it. Hide the printed number from assistive tech then, or it is read twice.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-items-end cyber-gap-lg">
  <div class="cyber-gauge cyber-gauge--sm" style="--gauge-value: 64">
    <meter class="cyber-sr-only" min="0" max="16" value="10.2" aria-label="Memory in use, gigabytes">10.2 of 16 GB</meter>
    <span class="cyber-gauge__value" aria-hidden="true">10.2</span>
    <span class="cyber-gauge__label" aria-hidden="true">GB</span>
  </div>
  <div class="cyber-gauge cyber-gauge--lg cyber-gauge--half cyber-gauge--yellow" style="--gauge-value: 58">
    <meter class="cyber-sr-only" min="0" max="240" value="139" aria-label="Speed, kilometres per hour">139 of 240 km/h</meter>
    <span class="cyber-gauge__value" aria-hidden="true">139</span>
    <span class="cyber-gauge__label" aria-hidden="true">km/h</span>
  </div>
</div>`,
    },
    {
      id: 'live',
      title: 'A value that moves',
      description:
        'Write the new number to `--gauge-value`, `aria-valuenow` and the text. The sweep is a CSS transition, so reduced motion turns it off.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-items-center cyber-gap-lg">
  <div class="cyber-gauge" id="reactor" role="meter" aria-label="Reactor load" aria-valuenow="30" aria-valuemin="0" aria-valuemax="100" aria-valuetext="30 percent" style="--gauge-value: 30; --gauge-warning: 70; --gauge-danger: 90">
    <span class="cyber-gauge__value"><span id="reactor-value">30</span><span class="cyber-gauge__unit">%</span></span>
    <span class="cyber-gauge__label">Load</span>
  </div>
  <label class="cyber-field" style="flex: 1 1 12rem">
    <span class="cyber-field__label">Throttle</span>
    <input class="cyber-range" id="throttle" type="range" min="0" max="100" value="30" style="--range-value: 30%">
  </label>
</div>`,
      js: `const gauge = document.getElementById('reactor');
document.getElementById('throttle').addEventListener('input', ({ target }) => {
  target.style.setProperty('--range-value', target.value + '%');
  gauge.style.setProperty('--gauge-value', target.value);
  gauge.setAttribute('aria-valuenow', target.value);
  gauge.setAttribute('aria-valuetext', target.value + ' percent');
  document.getElementById('reactor-value').textContent = target.value;
});`,
    },
  ],
  accessibility: [
    '`role="meter"` needs a name and `aria-valuenow`, `aria-valuemin` and `aria-valuemax`. Its contents are not read, so put the unit and the state in `aria-valuetext`: "91 degrees, critical".',
    'Print the number. An arc is a rough answer, and colour alone does not say "critical".',
    'Use it for a measurement inside a known range. A task that is running is a progress bar.',
    'In forced colours the lit cells, the scale and its ticks take system colours.',
    'The sweep stops under reduced motion. Browsers that cannot animate a registered property jump to the value.',
  ],
  aria: [
    {
      attribute: 'role="meter"',
      on: '`cyber-gauge`',
      why: 'Announces a measurement. Leave it out when a native `<meter>` is inside.',
    },
    {
      attribute: 'aria-valuenow` + `aria-valuemin` + `aria-valuemax',
      on: '`cyber-gauge`',
      why: 'The value and its range, in the unit of the scale.',
    },
    {
      attribute: 'aria-valuetext',
      on: '`cyber-gauge`',
      why: 'What is read instead of the bare number.',
    },
  ],
};

const tree: ModuleDoc = {
  slug: 'tree',
  name: 'Tree',
  summary:
    'Files, networks, org charts: branches on native details, joined by circuit traces that light up on the way to the current item.',
  behaviour: 'no-js',
  thumbnail: `<ul class="cyber-tree" role="list">
  <li><details open>
    <summary class="cyber-tree__row">${icon('folder-open')} <span class="cyber-tree__label">relay-04</span></summary>
    <ul role="list">
      <li><a class="cyber-tree__row" href="#files">${icon('file-code')} <span class="cyber-tree__label">boot.sys</span></a></li>
      <li><a class="cyber-tree__row" href="#files" aria-current="true">${icon('file-text')} <span class="cyber-tree__label">ice.log</span></a></li>
    </ul>
  </details></li>
</ul>`,
  examples: [
    {
      id: 'files',
      title: 'File tree',
      description:
        'Nested lists; a branch is a `<details>` with the row class on its `<summary>`. `aria-current` lights the row and every trace that leads to it.',
      html: `<nav aria-label="Files on relay 04">
  <ul class="cyber-tree" role="list">
    <li><details open>
      <summary class="cyber-tree__row">${icon('server')} <span class="cyber-tree__label">relay-04</span> <span class="cyber-tree__meta">4 items</span></summary>
      <ul role="list">
        <li><details>
          <summary class="cyber-tree__row">${icon('folder')} <span class="cyber-tree__label">daemons</span></summary>
          <ul role="list">
            <li><a class="cyber-tree__row" href="#files">${icon('file-code')} <span class="cyber-tree__label">watchdog.rs</span></a></li>
            <li><a class="cyber-tree__row" href="#files">${icon('file-code')} <span class="cyber-tree__label">spoof.rs</span></a></li>
          </ul>
        </details></li>
        <li><details open>
          <summary class="cyber-tree__row">${icon('folder-open')} <span class="cyber-tree__label">logs</span></summary>
          <ul role="list">
            <li><a class="cyber-tree__row" href="#files">${icon('file-text')} <span class="cyber-tree__label">uplink.log</span> <span class="cyber-tree__meta">48 KB</span></a></li>
            <li><details open>
              <summary class="cyber-tree__row">${icon('folder-open')} <span class="cyber-tree__label">2077-11</span></summary>
              <ul role="list">
                <li><a class="cyber-tree__row" href="#files" aria-current="page">${icon('file-text')} <span class="cyber-tree__label">ice.log</span> <span class="cyber-tree__meta">12 KB</span></a></li>
                <li><a class="cyber-tree__row" href="#files">${icon('file-text')} <span class="cyber-tree__label">trace-of-the-second-intrusion-attempt.log</span> <span class="cyber-tree__meta">3 MB</span></a></li>
              </ul>
            </details></li>
          </ul>
        </details></li>
        <li><a class="cyber-tree__row" href="#files">${icon('key')} <span class="cyber-tree__label">session.key</span></a></li>
        <li><a class="cyber-tree__row" href="#files">${icon('file')} <span class="cyber-tree__label">README</span></a></li>
      </ul>
    </details></li>
  </ul>
</nav>`,
    },
    {
      id: 'network',
      title: 'Network map',
      description:
        'A row that does nothing is a `<span>`. The end of a row takes a state, a size or a badge.',
      html: `<ul class="cyber-tree cyber-tree--lg cyber-tree--green" role="list" aria-label="Relay chain">
  <li><span class="cyber-tree__row">${icon('globe')} <span class="cyber-tree__label">Uplink</span> <span class="cyber-tree__meta">Online</span></span>
    <ul role="list">
      <li><span class="cyber-tree__row">${icon('server')} <span class="cyber-tree__label">Kabuki 04</span> <span class="cyber-tree__meta">12 ms</span></span>
        <ul role="list">
          <li><span class="cyber-tree__row" aria-current="true">${icon('cpu')} <span class="cyber-tree__label">Your deck</span> <span class="cyber-tree__meta">You are here</span></span></li>
          <li><span class="cyber-tree__row">${icon('camera')} <span class="cyber-tree__label">Drone eye</span> <span class="cyber-tree__meta">31 ms</span></span></li>
        </ul>
      </li>
      <li><span class="cyber-tree__row">${icon('wifi-off')} <span class="cyber-tree__label">Badlands 17</span> <span class="cyber-tree__meta">Offline</span></span></li>
    </ul>
  </li>
</ul>`,
    },
    {
      id: 'dense',
      title: 'Dense, with buttons',
      description:
        '`cyber-tree--sm` for a side panel. `--tree-indent` and `--tree-row` set any other step.',
      html: `<ul class="cyber-tree cyber-tree--sm cyber-tree--magenta" role="list" aria-label="Schema" style="max-width: 18rem">
  <li><details open>
    <summary class="cyber-tree__row">${icon('database')} <span class="cyber-tree__label">ledger</span></summary>
    <ul role="list">
      <li><details open>
        <summary class="cyber-tree__row">${icon('table')} <span class="cyber-tree__label">contracts</span></summary>
        <ul role="list">
          <li><button class="cyber-tree__row" type="button">${icon('key')} <span class="cyber-tree__label">id</span> <span class="cyber-tree__meta">uuid</span></button></li>
          <li><button class="cyber-tree__row" type="button" aria-current="true">${icon('hash')} <span class="cyber-tree__label">bounty</span> <span class="cyber-tree__meta">bigint</span></button></li>
          <li><button class="cyber-tree__row" type="button">${icon('clock')} <span class="cyber-tree__label">closed_at</span> <span class="cyber-tree__meta">time</span></button></li>
        </ul>
      </details></li>
      <li><details>
        <summary class="cyber-tree__row">${icon('table')} <span class="cyber-tree__label">runners</span></summary>
        <ul role="list">
          <li><button class="cyber-tree__row" type="button">${icon('key')} <span class="cyber-tree__label">handle</span> <span class="cyber-tree__meta">text</span></button></li>
        </ul>
      </details></li>
    </ul>
  </details></li>
</ul>`,
    },
  ],
  accessibility: [
    'Nested lists are announced with their level and length, and `<summary>` with "expanded" or "collapsed". Nothing else is needed.',
    'Do not add `role="tree"`. It promises arrow keys, Home, End and type-ahead, and those need a script of your own.',
    'Wrap a tree of links in a `<nav>` with a name. A list without links takes the `aria-label` itself.',
    'The state at the end of a row is text. The lit trace is a second sign for the same `aria-current`.',
    'Long names wrap inside their row, so nothing is cut off on a phone.',
  ],
  aria: [
    {
      attribute: 'aria-current="page"',
      on: 'The row of the open item',
      why: 'Announces it and lights the trace. Use `"true"` when the item is not a page.',
    },
    {
      attribute: 'aria-label',
      on: 'The `<nav>`, or the outermost list',
      why: 'Says what the tree holds.',
    },
  ],
  keyboard: [
    {
      keys: 'Tab',
      action: 'Moves through the rows that can act. Rows of a closed branch are skipped.',
    },
    { keys: 'Enter or Space', action: 'Opens or closes a branch.' },
    { keys: 'Enter', action: 'Follows a link.' },
  ],
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WEEKDAY_ROW = WEEKDAYS.map((day) => `<th scope="col" abbr="${day}">${day.slice(0, 2)}</th>`);

/** The rows of November 2077, a Monday to a Tuesday, and the first days of December. */
function november(day: (date: number, name: string) => string, rows = 5): string {
  const cells = Array.from({ length: 35 }, (_, i) => {
    const name = `${WEEKDAYS[i % 7]} ${i < 30 ? i + 1 : i - 29} ${i < 30 ? 'November' : 'December'} 2077`;
    return i < 30
      ? `<td>${day(i + 1, name)}</td>`
      : `<td><span class="cyber-calendar__day cyber-calendar__day--outside">${i - 29}</span></td>`;
  });
  const weeks = Array.from({ length: rows }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  return `    <thead><tr>${WEEKDAY_ROW.join('')}</tr></thead>
    <tbody>
${weeks.map((week) => `      <tr>\n        ${week.join('\n        ')}\n      </tr>`).join('\n')}
    </tbody>`;
}

const iso = (date: number) => `2077-11-${String(date).padStart(2, '0')}`;

const calendar: ModuleDoc = {
  slug: 'calendar',
  name: 'Calendar',
  summary:
    'A date picker on a real table: one day or a whole period without script, with today, events and closed days marked.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-calendar cyber-calendar--sm cyber-calendar--range">
  <table class="cyber-calendar__grid" aria-label="November 2077">
${november((date, name) => {
  const today = date === 4 ? ' aria-current="date"' : '';
  const state = date === 9 || date === 18 ? ' checked' : '';
  return `<label class="cyber-calendar__day"><input type="checkbox" name="period" value="${iso(date)}" aria-label="${name}"${today}${state}>${date}</label>`;
}, 3)}
  </table>
</div>`,
  examples: [
    {
      id: 'picker',
      title: 'Pick a day',
      description:
        'Each day is a `<label>` around a radio button, so the browser handles selection, arrow keys and the form. `aria-current="date"` on the radio button locks brackets on to today.',
      html: `<div class="cyber-calendar">
  <div class="cyber-calendar__header">
    <h3 class="cyber-calendar__title" id="pick-month">November 2077</h3>
    <a class="cyber-btn cyber-btn--sm cyber-btn--icon" href="#picker" aria-label="October 2077">${icon('chevron-left')}</a>
    <a class="cyber-btn cyber-btn--sm cyber-btn--icon" href="#picker" aria-label="December 2077">${icon('chevron-right')}</a>
  </div>
  <table class="cyber-calendar__grid" aria-labelledby="pick-month">
${november((date, name) => {
  const today = date === 4 ? ' aria-current="date"' : '';
  const state = date === 11 ? ' checked' : date === 20 || date === 21 ? ' disabled' : '';
  return `<label class="cyber-calendar__day"><input type="radio" name="date" value="${iso(date)}" aria-label="${name}"${today}${state}>${date}</label>`;
})}
  </table>
</div>`,
    },
    {
      id: 'range',
      title: 'Pick a period',
      description:
        'With `cyber-calendar--range` every day between the first and the last checked one is filled. The CSS only draws the period. It does not stop a third checkbox, and a form sends every checked day: your code takes the earliest and the latest as the two ends.',
      html: `<div class="cyber-calendar cyber-calendar--range cyber-calendar--magenta">
  <div class="cyber-calendar__header">
    <h3 class="cyber-calendar__title" id="range-month">November 2077</h3>
  </div>
  <table class="cyber-calendar__grid" aria-labelledby="range-month">
${november((date, name) => {
  const state = date === 10 || date === 24 ? ' checked' : '';
  return `<label class="cyber-calendar__day"><input type="checkbox" name="period" value="${iso(date)}" aria-label="${name}"${state}>${date}</label>`;
})}
  </table>
</div>`,
    },
    {
      id: 'events',
      title: 'Days that link, with events',
      description:
        '`cyber-calendar__events` draws one mark per event from `--calendar-events`, up to four. Days without a link are a `<span>`.',
      html: `<div class="cyber-calendar cyber-calendar--lg cyber-calendar--green">
  <div class="cyber-calendar__header">
    <h3 class="cyber-calendar__title" id="jobs-month">Jobs, November 2077</h3>
  </div>
  <table class="cyber-calendar__grid" aria-labelledby="jobs-month">
${november((date) => {
  const jobs = { 2: 1, 4: 3, 9: 2, 12: 1, 17: 4, 25: 2 }[date];
  const time = `<time datetime="${iso(date)}">${date}</time>`;
  if (!jobs) return `<span class="cyber-calendar__day">${time}</span>`;
  const today = date === 4 ? ' aria-current="date"' : '';
  return `<a class="cyber-calendar__day" href="#events"${today}>${time}<span class="cyber-calendar__events" role="img" aria-label="${jobs} ${jobs === 1 ? 'job' : 'jobs'}" style="--calendar-events: ${jobs}"></span></a>`;
})}
  </table>
</div>`,
    },
  ],
  accessibility: [
    'The month is a `<table>` with a column header per weekday, so a screen reader says the weekday with every day. `aria-labelledby` ties it to the title.',
    'A radio button or checkbox takes the full date as `aria-label`: "Thursday 4 November 2077", not "4".',
    'Print the chosen period in words next to the calendar. The days in between are filled, not announced.',
    'Today has brackets, a selected day a solid plate, a closed day a line through it. None of them depends on colour.',
    'The previous and next links say which month they open.',
  ],
  aria: [
    {
      attribute: 'aria-current="date"',
      on: 'The link, button or input of today',
      why: 'Announces and brackets it.',
    },
    {
      attribute: 'aria-pressed="true"',
      on: 'A day that is a `<button>`',
      why: 'Selects it, when a script of yours keeps the state instead of a form.',
    },
    {
      attribute: 'aria-disabled="true"',
      on: 'A day that cannot be chosen',
      why: 'For a link or a span. Buttons and inputs take `disabled`.',
    },
  ],
  keyboard: [
    {
      keys: 'Tab',
      action:
        'Enters the month at the selected day when the days are radio buttons, else moves from day to day.',
    },
    { keys: 'Arrow keys', action: 'Move the selection by one day between radio buttons.' },
    { keys: 'Space', action: 'Checks the focused day.' },
  ],
};

const chat: ModuleDoc = {
  slug: 'chat',
  name: 'Chat',
  summary:
    'A comms channel: messages in cut-corner bubbles, notices, a typing signal and a composer. It opens at the last message.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-chat">
  <div class="cyber-chat__log"><ol role="list">
    <li class="cyber-chat__message cyber-chat__message--magenta">
      <div class="cyber-chat__bubble"><p class="cyber-chat__meta"><b class="cyber-chat__author">Moth</b> 01:32</p><p>Cameras are blind.</p></div>
    </li>
    <li class="cyber-chat__message cyber-chat__message--out">
      <div class="cyber-chat__bubble"><p>Going in.</p></div>
    </li>
  </ol></div>
</div>`,
  examples: [
    {
      id: 'channel',
      title: 'Channel',
      description:
        '`cyber-chat__message--out` is your side. The log scrolls after `--chat-height`, starts at its end and stays there while messages arrive. The composer is a plain form: Send does nothing here, and the example "Sending" adds the message with a script.',
      html: `<section class="cyber-chat" aria-labelledby="channel-name">
  <header class="cyber-chat__header">
    <h3 class="cyber-chat__title" id="channel-name">Kestrel job</h3>
    <span class="cyber-status"><span class="cyber-status__dot"></span>Encrypted</span>
  </header>
  <div class="cyber-chat__log" role="log" aria-label="Messages" tabindex="0">
    <ol role="list">
      <li class="cyber-chat__notice">Kade joined the channel</li>
      <li class="cyber-chat__message cyber-chat__message--yellow">
        <span class="cyber-avatar cyber-avatar--sm cyber-avatar--yellow"><img src="${CREW}/kade.svg" alt=""></span>
        <div class="cyber-chat__bubble">
          <p class="cyber-chat__meta"><b class="cyber-chat__author">Kade</b> <time datetime="2077-11-04T01:31">01:31</time></p>
          <p>Two guards on the loading dock. I can take the stairs instead.</p>
        </div>
      </li>
      <li class="cyber-chat__message cyber-chat__message--magenta">
        <span class="cyber-avatar cyber-avatar--sm cyber-avatar--magenta"><img src="${CREW}/moth.svg" alt=""></span>
        <div class="cyber-chat__bubble">
          <p class="cyber-chat__meta"><b class="cyber-chat__author">Moth</b> <time datetime="2077-11-04T01:32">01:32</time></p>
          <p>Cameras 3 to 9 are blind. You have four minutes.</p>
        </div>
      </li>
      <li class="cyber-chat__message cyber-chat__message--out">
        <div class="cyber-chat__bubble">
          <p class="cyber-chat__meta"><b class="cyber-chat__author">You</b> <time datetime="2077-11-04T01:33">01:33</time></p>
          <p>Copy. Stairs it is.</p>
        </div>
      </li>
    </ol>
  </div>
  <p class="cyber-chat__typing">Moth is typing</p>
  <form class="cyber-chat__composer" method="post">
    <input class="cyber-input" name="message" aria-label="Message" placeholder="Message the crew" autocomplete="off">
    <button class="cyber-btn cyber-btn--filled" type="submit">Send</button>
  </form>
</section>`,
    },
    {
      id: 'attachments',
      title: 'Code, files and links',
      description:
        '`cyber-chat__attachment` is a file as one link. A bubble holds any other component too. A read receipt goes in the meta line, with its meaning in the `aria-label`.',
      html: `<section class="cyber-chat cyber-chat--magenta" aria-labelledby="vault-name">
  <header class="cyber-chat__header"><h3 class="cyber-chat__title" id="vault-name">Vault lock</h3></header>
  <div class="cyber-chat__log" role="log" aria-label="Messages" tabindex="0">
    <ol role="list">
      <li class="cyber-chat__message">
        <span class="cyber-avatar cyber-avatar--sm cyber-avatar--magenta"><img src="${CREW}/moth.svg" alt=""></span>
        <div class="cyber-chat__bubble">
          <p class="cyber-chat__meta"><b class="cyber-chat__author">Moth</b> <time datetime="2077-11-04T01:40">01:40</time></p>
          <p>The lock wants a signed handshake. This gets you past it:</p>
          <div class="cyber-code">
            <pre class="cyber-code__body" tabindex="0" role="region" aria-label="Handshake command"><code><span class="cyber-code__line">breach --lock vault-2 --sign ./session.key</span></code></pre>
          </div>
        </div>
      </li>
      <li class="cyber-chat__message">
        <span class="cyber-avatar cyber-avatar--sm cyber-avatar--magenta"><img src="${CREW}/moth.svg" alt=""></span>
        <div class="cyber-chat__bubble">
          <p class="cyber-chat__meta"><b class="cyber-chat__author">Moth</b> <time datetime="2077-11-04T01:41">01:41</time></p>
          <a class="cyber-chat__attachment" href="#attachments">${icon('key', 24)} <span>session.key <span class="cyber-chat__meta">2 KB, expires 02:15</span></span> ${icon('download')}</a>
        </div>
      </li>
      <li class="cyber-chat__message cyber-chat__message--out">
        <div class="cyber-chat__bubble">
          <p class="cyber-chat__meta"><b class="cyber-chat__author">You</b> <time datetime="2077-11-04T01:42">01:42</time> <span role="img" aria-label="Read">${icon('double-check')}</span></p>
          <p>We are in. The ledger is at <a href="#attachments">relay-04/ledger</a>.</p>
        </div>
      </li>
    </ol>
  </div>
</section>`,
    },
    {
      id: 'send',
      title: 'Sending',
      description:
        'The framework styles the channel; adding a message is your code. Set the text with `textContent`, never as HTML.',
      html: `<section class="cyber-chat cyber-chat--green" id="ops" aria-label="Operator channel" style="--chat-height: 14rem">
  <div class="cyber-chat__log" role="log" aria-label="Messages" tabindex="0">
    <ol role="list">
      <li class="cyber-chat__message">
        <div class="cyber-chat__bubble">
          <p class="cyber-chat__meta"><b class="cyber-chat__author">Operator</b></p>
          <p>Line is clean. Say something.</p>
        </div>
      </li>
    </ol>
  </div>
  <form class="cyber-chat__composer" method="post">
    <input class="cyber-input cyber-input--green" name="message" aria-label="Message to the operator" autocomplete="off" required>
    <button class="cyber-btn cyber-btn--green" type="submit">Send</button>
  </form>
</section>`,
      js: `const ops = document.getElementById('ops');
ops.querySelector('form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  const item = document.createElement('li');
  item.className = 'cyber-chat__message cyber-chat__message--out';
  const bubble = document.createElement('div');
  bubble.className = 'cyber-chat__bubble';
  bubble.textContent = form.elements.message.value;
  item.append(bubble);
  ops.querySelector('ol').append(item);
  form.reset();
});`,
    },
  ],
  accessibility: [
    'Put `role="log"` on the scrolling box and keep the `<ol>` inside it: new messages are announced politely, and the list still says how many there are.',
    'The log scrolls, so it needs `tabindex="0"` and a name. Then the keyboard can reach it.',
    'Start each message with its author and time, in text. Side and colour do not say who wrote it.',
    'An avatar next to a printed name is decoration: `alt=""`.',
    'Keep the typing line outside the log, or every change of it is read out. Its blocks stand still under reduced motion.',
    'Name the message field with a `<label>` or an `aria-label`. A placeholder is not a name.',
  ],
  aria: [
    {
      attribute: 'role="log"` + `aria-label',
      on: '`cyber-chat__log`',
      why: 'Announces messages as they are added, without interrupting.',
    },
    {
      attribute: 'tabindex="0"',
      on: '`cyber-chat__log`',
      why: 'Lets the keyboard scroll it.',
    },
  ],
  keyboard: [
    { keys: 'Tab', action: 'Goes to the log, the links in it, then the composer.' },
    { keys: 'Up and Down', action: 'Scroll the log while it has focus.' },
    { keys: 'Enter', action: 'Sends the message from a single-line field.' },
  ],
};

/** Live data and people: figures, dials, trees, dates and messages. */
export const LIVE_DOCS: ModuleDoc[] = [stat, gauge, tree, calendar, chat];
