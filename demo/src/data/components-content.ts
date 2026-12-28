import { SITE_URL } from '../site';

import { icon } from './icon';

import type { ModuleDoc } from './types';

// Portraits in demo/public/crew, under the path the site is served from.
export const CREW = `${new URL(SITE_URL).pathname}/crew`;

const avatar: ModuleDoc = {
  slug: 'avatar',
  name: 'Avatar',
  summary:
    'Cut-corner portraits and initials, with a presence marker whose shape says as much as its colour.',
  behaviour: 'no-js',
  examples: [
    {
      id: 'portraits',
      title: 'Portraits and initials',
      description:
        'Put an `<img>` or initials inside. `--sm` and `--lg` set the size; `--avatar-size` takes any other.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-items-center cyber-gap-sm">
  <span class="cyber-avatar cyber-avatar--lg"><img src="${CREW}/vesper.svg" alt="Vesper Quill"></span>
  <span class="cyber-avatar cyber-avatar--magenta"><img src="${CREW}/moth.svg" alt="Moth"></span>
  <span class="cyber-avatar cyber-avatar--yellow"><span role="img" aria-label="Kade Oduya">KO</span></span>
  <span class="cyber-avatar cyber-avatar--green cyber-avatar--sm"><span role="img" aria-label="Juno Reyes">JR</span></span>
</div>`,
    },
    {
      id: 'presence',
      title: 'Presence',
      description:
        'Solid is online, half full is away, split by a bar is busy, hollow is offline. The `aria-label` says it in words.',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-gap-md">
  <span class="cyber-avatar">
    <img src="${CREW}/vesper.svg" alt="Vesper Quill">
    <span class="cyber-avatar__status cyber-avatar__status--online" role="img" aria-label="Online"></span>
  </span>
  <span class="cyber-avatar">
    <img src="${CREW}/kade.svg" alt="Kade Oduya">
    <span class="cyber-avatar__status cyber-avatar__status--away" role="img" aria-label="Away"></span>
  </span>
  <span class="cyber-avatar">
    <img src="${CREW}/moth.svg" alt="Moth">
    <span class="cyber-avatar__status cyber-avatar__status--busy" role="img" aria-label="Busy"></span>
  </span>
  <span class="cyber-avatar">
    <span role="img" aria-label="Juno Reyes">JR</span>
    <span class="cyber-avatar__status" role="img" aria-label="Offline"></span>
  </span>
</div>`,
    },
    {
      id: 'group',
      title: 'Crew',
      description: '`cyber-avatar-group` overlaps a list. Say how many more in the last plate.',
      html: `<ul class="cyber-avatar-group" role="list" aria-label="Crew on the Kestrel job">
  <li><span class="cyber-avatar"><img src="${CREW}/vesper.svg" alt="Vesper Quill"></span></li>
  <li><span class="cyber-avatar"><img src="${CREW}/kade.svg" alt="Kade Oduya"></span></li>
  <li><span class="cyber-avatar"><img src="${CREW}/moth.svg" alt="Moth"></span></li>
  <li><span class="cyber-avatar"><span role="img" aria-label="and 4 more">+4</span></span></li>
</ul>`,
    },
  ],
  accessibility: [
    'Give the portrait an `alt` with the person\'s name. When the name is printed right next to it, use `alt=""` so it is not read twice.',
    'Initials are read letter by letter. Wrap them in an element with `role="img"` and an `aria-label` that holds the full name.',
    'The presence marker needs `role="img"` and an `aria-label` such as "Online". Its four shapes differ, so colour is never the only sign.',
  ],
  aria: [
    {
      attribute: 'role="img"` + `aria-label',
      on: 'Initials and `cyber-avatar__status`',
      why: 'Names what is only drawn.',
    },
    {
      attribute: 'aria-label',
      on: '`cyber-avatar-group`',
      why: 'Says what the people have in common.',
    },
  ],
};

const chip: ModuleDoc = {
  slug: 'chip',
  name: 'Chip',
  summary:
    'Tags drawn as integrated circuits, contact pins included: static, selectable or removable.',
  behaviour: 'no-js',
  examples: [
    {
      id: 'select',
      title: 'Selectable',
      description:
        'A `<label>` around a native checkbox. The box is the status light on the chip, and it submits with a form.',
      html: `<fieldset class="cyber-flex cyber-flex-wrap cyber-gap-xs" style="border: 0">
  <legend class="cyber-field__label">Loadout</legend>
  <label class="cyber-chip"><input type="checkbox" name="loadout" value="optics" checked> Optics</label>
  <label class="cyber-chip"><input type="checkbox" name="loadout" value="stealth" checked> Stealth</label>
  <label class="cyber-chip"><input type="checkbox" name="loadout" value="breach"> ICE breaker</label>
  <label class="cyber-chip"><input type="checkbox" name="loadout" value="mantis" disabled> Mantis arms</label>
</fieldset>`,
    },
    {
      id: 'single',
      title: 'One of several',
      description: 'Radio buttons work the same way when only one chip may be on.',
      html: `<fieldset class="cyber-flex cyber-flex-wrap cyber-gap-xs" style="border: 0">
  <legend class="cyber-field__label">Route</legend>
  <label class="cyber-chip cyber-chip--green"><input type="radio" name="route" value="relay" checked> Relay chain</label>
  <label class="cyber-chip cyber-chip--green"><input type="radio" name="route" value="direct"> Direct</label>
  <label class="cyber-chip cyber-chip--green"><input type="radio" name="route" value="dead-drop"> Dead drop</label>
</fieldset>`,
    },
    {
      id: 'static',
      title: 'Static, in colours',
      html: `<div class="cyber-flex cyber-flex-wrap cyber-gap-xs">
  <span class="cyber-chip">Kiroshi MK.4</span>
  <span class="cyber-chip cyber-chip--magenta">Restricted</span>
  <span class="cyber-chip cyber-chip--yellow">Refurbished</span>
  <span class="cyber-chip cyber-chip--green">Licensed</span>
</div>`,
    },
    {
      id: 'removable',
      title: 'Removable',
      description:
        'Add a `cyber-chip__remove` button that names what it removes. Taking the chip away is the one thing here that needs script.',
      html: `<ul class="cyber-flex cyber-flex-wrap cyber-gap-xs" style="list-style: none" role="list" tabindex="-1" aria-label="Active filters">
  <li><span class="cyber-chip">Watson <button class="cyber-chip__remove" type="button" aria-label="Remove filter Watson"></button></span></li>
  <li><span class="cyber-chip">Night shift <button class="cyber-chip__remove" type="button" aria-label="Remove filter Night shift"></button></span></li>
  <li><span class="cyber-chip">Over €$ 5,000 <button class="cyber-chip__remove" type="button" aria-label="Remove filter Over 5,000 eurodollars"></button></span></li>
</ul>`,
      js: `document.querySelectorAll('.cyber-chip__remove').forEach((button) => {
  button.addEventListener('click', () => {
    const item = button.closest('li');
    // Keep keyboard users in the list: focus moves to a neighbour, or to the empty list
    const list = item.parentElement;
    const next = item.nextElementSibling ?? item.previousElementSibling;
    item.remove();
    (next?.querySelector('button') ?? list).focus();
  });
});`,
    },
  ],
  accessibility: [
    'Selection is a native checkbox or radio button, so it is announced, submitted and reset like any other.',
    'Group chips that belong together in a `<fieldset>` with a `<legend>`.',
    'A remove button says which chip it removes: "Remove filter Watson", not "Remove". Move focus to a neighbour after removing, and to the list when none is left.',
    'The light is hollow when off and solid when on, so the state does not depend on colour.',
  ],
  aria: [
    {
      attribute: 'aria-label',
      on: '`cyber-chip__remove`',
      why: 'The cross is drawn with CSS. The label is its only name.',
    },
  ],
  keyboard: [
    { keys: 'Tab', action: 'Moves between checkbox chips and remove buttons.' },
    { keys: 'Space', action: 'Turns a checkbox chip on or off.' },
    { keys: 'Arrow keys', action: 'Move the selection between radio chips.' },
  ],
};

const kbd: ModuleDoc = {
  slug: 'kbd',
  name: 'Kbd',
  summary: 'Backlit key caps for keyboard shortcuts.',
  behaviour: 'no-js',
  examples: [
    {
      id: 'shortcuts',
      title: 'Shortcuts',
      description: 'One `<kbd>` per key. The size follows the text around it.',
      html: `<p>Open the quickhack menu with <kbd class="cyber-kbd">Ctrl</kbd> + <kbd class="cyber-kbd">K</kbd>, or press <kbd class="cyber-kbd">Esc</kbd> to jack out.</p>`,
    },
    {
      id: 'table',
      title: 'In a reference list',
      html: `<dl class="cyber-dl">
  <div><dt>Ping the subnet</dt><dd><kbd class="cyber-kbd">Shift</kbd> <kbd class="cyber-kbd">P</kbd></dd></div>
  <div><dt>Next camera</dt><dd><kbd class="cyber-kbd">→</kbd></dd></div>
  <div><dt>Burn the logs</dt><dd><kbd class="cyber-kbd">Ctrl</kbd> <kbd class="cyber-kbd">Shift</kbd> <kbd class="cyber-kbd">Del</kbd></dd></div>
</dl>`,
    },
  ],
  accessibility: [
    'Use the `<kbd>` element: it is the one that means "key the user presses".',
    'Write key names the way they are printed on the key. For symbols such as `⌘`, add an `aria-label` with the name.',
  ],
};

const list: ModuleDoc = {
  slug: 'list',
  name: 'List',
  summary: 'Rows with a leading and a trailing slot, static or as links and buttons.',
  behaviour: 'no-js',
  thumbnail: `<ul class="cyber-list" role="list">
  <li><a class="cyber-list__item" href="#gigs" aria-current="true">
    <span class="cyber-list__body">The Kestrel job<span class="cyber-list__meta">Watson, 02:00</span></span>
    <span class="cyber-list__trail">€$ 12,000</span>
  </a></li>
  <li><a class="cyber-list__item" href="#gigs">
    <span class="cyber-list__body">Cold storage<span class="cyber-list__meta">Arroyo, 04:30</span></span>
    <span class="cyber-list__trail">€$ 8,500</span>
  </a></li>
</ul>`,
  examples: [
    {
      id: 'gigs',
      title: 'Linked rows',
      description:
        'The row class goes on the link, so the whole row is the target. `aria-current="true"` marks the open one.',
      html: `<ul class="cyber-list" role="list">
  <li><a class="cyber-list__item" href="#gigs" aria-current="true">
    <span class="cyber-list__lead">${icon('database', 24)}</span>
    <span class="cyber-list__body">The Kestrel job<span class="cyber-list__meta">Data heist, Watson, 02:00</span></span>
    <span class="cyber-list__trail">€$ 12,000</span>
  </a></li>
  <li><a class="cyber-list__item" href="#gigs">
    <span class="cyber-list__lead">${icon('lock', 24)}</span>
    <span class="cyber-list__body">Cold storage<span class="cyber-list__meta">Extraction, Arroyo, 04:30</span></span>
    <span class="cyber-list__trail">€$ 8,500</span>
  </a></li>
  <li><a class="cyber-list__item" href="#gigs">
    <span class="cyber-list__lead">${icon('camera', 24)}</span>
    <span class="cyber-list__body">Smile for the drone<span class="cyber-list__meta">Surveillance, Westbrook, 21:15</span></span>
    <span class="cyber-list__trail">€$ 3,200</span>
  </a></li>
</ul>`,
    },
    {
      id: 'buttons',
      title: 'Buttons and a disabled row',
      description: '`aria-pressed="true"` shows and announces the chosen one.',
      html: `<ul class="cyber-list" role="list" aria-label="Uplinks">
  <li><button class="cyber-list__item" type="button" aria-pressed="true">
    <span class="cyber-list__lead">${icon('signal', 24)}</span>
    <span class="cyber-list__body">Relay 04, Kabuki</span>
    <span class="cyber-list__trail">12 ms</span>
  </button></li>
  <li><button class="cyber-list__item" type="button" aria-pressed="false">
    <span class="cyber-list__lead">${icon('signal', 24)}</span>
    <span class="cyber-list__body">Relay 11, Pacifica</span>
    <span class="cyber-list__trail">48 ms</span>
  </button></li>
  <li><button class="cyber-list__item" type="button" disabled>
    <span class="cyber-list__lead">${icon('wifi-off', 24)}</span>
    <span class="cyber-list__body">Relay 17, Badlands<span class="cyber-list__meta">Offline since the storm</span></span>
  </button></li>
</ul>`,
    },
    {
      id: 'static',
      title: 'Static rows',
      description: 'Without a link the class goes on the `<li>`. Controls can sit in the slots.',
      html: `<ul class="cyber-list" role="list">
  <li class="cyber-list__item">
    <span class="cyber-avatar cyber-avatar--sm"><img src="${CREW}/vesper.svg" alt=""></span>
    <span class="cyber-list__body">Vesper Quill<span class="cyber-list__meta">Netrunner</span></span>
    <span class="cyber-badge cyber-badge--online">Online</span>
  </li>
  <li class="cyber-list__item">
    <span class="cyber-avatar cyber-avatar--sm cyber-avatar--yellow"><img src="${CREW}/kade.svg" alt=""></span>
    <span class="cyber-list__body">Kade Oduya<span class="cyber-list__meta">Solo</span></span>
    <span class="cyber-badge cyber-badge--away">Away</span>
  </li>
</ul>`,
    },
  ],
  accessibility: [
    'Keep the `<ul>` and one `<li>` per row, so the number of rows is announced.',
    'A row that acts is one link or one button. Do not nest a second control inside it.',
    'Icons in the leading slot are decoration. Hide them with `aria-hidden="true"`, as the icons here are.',
  ],
  aria: [
    {
      attribute: 'aria-current="true"',
      on: 'The link of the open row',
      why: 'Announces and styles the current row.',
    },
    {
      attribute: 'aria-pressed',
      on: 'A row that is a toggle button',
      why: 'Announces on or off, and styles the pressed row.',
    },
  ],
  keyboard: [
    { keys: 'Tab', action: 'Moves from row to row. The ring sits inside the row, never clipped.' },
    { keys: 'Enter', action: 'Follows the link or presses the button.' },
  ],
};

const dl: ModuleDoc = {
  slug: 'dl',
  name: 'Description list',
  summary: 'Spec sheets: a term and its value joined by a dotted leader, or stacked in columns.',
  behaviour: 'no-js',
  examples: [
    {
      id: 'leader',
      title: 'Spec sheet',
      description:
        'Wrap each pair in a `<div>`. A value too long for the line moves under its term.',
      html: `<dl class="cyber-dl">
  <div><dt>Model</dt><dd>Kiroshi Optics MK.4</dd></div>
  <div><dt>Zoom</dt><dd>12x</dd></div>
  <div><dt>Firmware</dt><dd>77.2.1-night</dd></div>
  <div><dt>Humanity cost</dt><dd>4</dd></div>
</dl>`,
    },
    {
      id: 'stacked',
      title: 'Stacked',
      description: '`cyber-dl--stacked` puts the value under its term, in as many columns as fit.',
      html: `<dl class="cyber-dl cyber-dl--stacked">
  <div><dt>Bounty</dt><dd>€$ 48,000</dd></div>
  <div><dt>Heat</dt><dd>4 of 5</dd></div>
  <div><dt>Last ping</dt><dd>03:12</dd></div>
  <div><dt>Alias</dt><dd>Moth</dd></div>
</dl>`,
    },
  ],
  accessibility: [
    '`<dl>`, `<dt>` and `<dd>` tie each value to its term. The `<div>` around a pair is allowed there and changes nothing for assistive tech.',
    'The leader is a border, so nothing reads out a row of dots.',
  ],
};

const timeline: ModuleDoc = {
  slug: 'timeline',
  name: 'Timeline',
  summary:
    'An ordered list on a rail: done, current, failed and pending steps, on one side or alternating.',
  behaviour: 'no-js',
  thumbnail: `<ol class="cyber-timeline" role="list">
  <li class="cyber-timeline__item cyber-timeline__item--done">
    <p class="cyber-timeline__title">Perimeter breached</p>
  </li>
  <li class="cyber-timeline__item" aria-current="step">
    <p class="cyber-timeline__title">Copying the ledger</p>
  </li>
  <li class="cyber-timeline__item">
    <p class="cyber-timeline__title">Exfil by the river</p>
  </li>
</ol>`,
  examples: [
    {
      id: 'heist',
      title: 'A job in progress',
      description:
        'Finished steps are filled on a solid rail, a failed one is an upright square, `aria-current="step"` rings the live one, the rest are hollow.',
      html: `<ol class="cyber-timeline" role="list">
  <li class="cyber-timeline__item cyber-timeline__item--done">
    <time class="cyber-timeline__time" datetime="2077-11-04T01:10">01:10, done</time>
    <p class="cyber-timeline__title">Perimeter breached</p>
    <p>Vesper looped cameras 3 to 9. The guards see an empty yard.</p>
  </li>
  <li class="cyber-timeline__item cyber-timeline__item--error">
    <time class="cyber-timeline__time" datetime="2077-11-04T01:32">01:32, failed</time>
    <p class="cyber-timeline__title">Elevator override</p>
    <p>New firmware rejected the key. Kade is taking the stairs.</p>
  </li>
  <li class="cyber-timeline__item" aria-current="step">
    <time class="cyber-timeline__time" datetime="2077-11-04T01:47">01:47, now</time>
    <p class="cyber-timeline__title">Copying the ledger</p>
    <p>412 of 900 GB through relay 04.</p>
  </li>
  <li class="cyber-timeline__item">
    <span class="cyber-timeline__time">02:15, planned</span>
    <p class="cyber-timeline__title">Exfil by the river</p>
  </li>
</ol>`,
    },
    {
      id: 'alternate',
      title: 'Alternating',
      description:
        '`cyber-timeline--alternate` uses both sides of the rail once the timeline itself is at least 30rem wide. In a narrow column it stays on one side.',
      html: `<ol class="cyber-timeline cyber-timeline--alternate" role="list">
  <li class="cyber-timeline__item cyber-timeline__item--done">
    <time class="cyber-timeline__time" datetime="2071">2071</time>
    <p class="cyber-timeline__title">First deck</p>
    <p>A salvaged Zetatech, two dead sectors, no cooling.</p>
  </li>
  <li class="cyber-timeline__item cyber-timeline__item--done">
    <time class="cyber-timeline__time" datetime="2074">2074</time>
    <p class="cyber-timeline__title">Joined the Kestrels</p>
    <p>Six runners, one van, a reputation for clean exits.</p>
  </li>
  <li class="cyber-timeline__item" aria-current="true">
    <time class="cyber-timeline__time" datetime="2077">2077</time>
    <p class="cyber-timeline__title">Went independent</p>
    <p>Own relay chain, own clients, own risk.</p>
  </li>
</ol>`,
    },
  ],
  accessibility: [
    'Use an `<ol>`: the order carries meaning and is announced.',
    'The markers are drawn. Say the state in the text as well, as the time line does here ("done", "failed", "now").',
    'Give a real date to `<time datetime="…">` and write it for people inside.',
  ],
  aria: [
    {
      attribute: 'aria-current="step"',
      on: 'The live item',
      why: 'Announces and rings the current step. Use `"true"` when the items are not steps.',
    },
  ],
};

const code: ModuleDoc = {
  slug: 'code',
  name: 'Code',
  summary:
    'A code frame with a header, line numbers that are never copied, highlighted lines, diffs and folded lines.',
  behaviour: 'no-js',
  thumbnail: `<figure class="cyber-code cyber-code--numbered">
  <figcaption class="cyber-code__header">breach.py</figcaption>
  <pre class="cyber-code__body"><code><span class="cyber-code__line"><span class="syntax-keyword">def</span> <span class="syntax-function">breach</span>(node):</span>
<span class="cyber-code__line cyber-code__line--highlight">    key = daemon.crack(node.ice)</span>
<span class="cyber-code__line">    <span class="syntax-keyword">return</span> node.open(key)</span></code></pre>
</figure>`,
  examples: [
    {
      id: 'numbered',
      title: 'Header, line numbers and a highlighted line',
      description:
        'Wrap each line in `cyber-code__line`. The numbers are CSS counters, so selecting the code copies only the code.',
      html: `<figure class="cyber-code cyber-code--numbered">
  <figcaption class="cyber-code__header">breach.py <span>Python</span></figcaption>
  <pre class="cyber-code__body" tabindex="0"><code><span class="cyber-code__line"><span class="syntax-keyword">def</span> <span class="syntax-function">breach</span>(node, timeout=<span class="syntax-number">30</span>):</span>
<span class="cyber-code__line">    <span class="syntax-comment"># black ICE bites back after 30 s</span></span>
<span class="cyber-code__line cyber-code__line--highlight">    key = daemon.crack(node.ice, timeout)</span>
<span class="cyber-code__line">    <span class="syntax-keyword">if</span> key <span class="syntax-keyword">is</span> None:</span>
<span class="cyber-code__line">        <span class="syntax-keyword">raise</span> TraceDetected(<span class="syntax-string">"jack out"</span>)</span>
<span class="cyber-code__line">    <span class="syntax-keyword">return</span> node.open(key)</span></code></pre>
</figure>`,
    },
    {
      id: 'diff',
      title: 'Diff',
      description: 'A plus or a minus in front of the line, with the tint as a second hint.',
      html: `<figure class="cyber-code">
  <figcaption class="cyber-code__header">relay.toml</figcaption>
  <pre class="cyber-code__body" tabindex="0"><code><span class="cyber-code__line">[uplink]</span>
<span class="cyber-code__line cyber-code__line--removed">hops = 2</span>
<span class="cyber-code__line cyber-code__line--added">hops = 5</span>
<span class="cyber-code__line cyber-code__line--added">jitter = "120ms"</span>
<span class="cyber-code__line">exit = "kabuki"</span></code></pre>
</figure>`,
    },
    {
      id: 'excerpt',
      title: 'An excerpt, with long lines folded',
      description:
        '`--code-start` is the number of the first line. `cyber-code--wrap` folds a line that is too long, and goes on under its start instead of under the number.',
      html: `<figure class="cyber-code cyber-code--numbered cyber-code--wrap" style="--code-start: 212">
  <figcaption class="cyber-code__header">trace.log</figcaption>
  <pre class="cyber-code__body" tabindex="0"><code><span class="cyber-code__line">02:14:07 handshake with relay-04 done in 24 ms</span>
<span class="cyber-code__line cyber-code__line--highlight">02:14:09 <span class="syntax-keyword">warn</span> relay-11 answered from an address outside its sector: 10.77.4.19 instead of 10.42.0.11, retrying over the harbour route</span>
<span class="cyber-code__line">02:14:12 route restored</span></code></pre>
</figure>`,
    },
    {
      id: 'inline',
      title: 'Inline',
      html: `<p>Set <code class="cyber-code--inline">hops = 5</code> before you touch anything owned by a corp.</p>`,
    },
  ],
  accessibility: [
    'A long line scrolls inside the frame. `tabindex="0"` on `cyber-code__body` lets the keyboard reach that scroll; with `cyber-code--wrap` nothing scrolls, and it can go.',
    'Put the file name in the `<figcaption>`, which names the figure.',
    'Added and removed lines carry a sign as well as a colour. Say "added" or "removed" in the text around it when the difference matters.',
  ],
  keyboard: [
    { keys: 'Tab', action: 'Focuses the code area when it has `tabindex="0"`.' },
    { keys: 'Arrow keys', action: 'Scroll the focused code area.' },
  ],
};

const meter: ModuleDoc = {
  slug: 'meter',
  name: 'Meter',
  summary: 'The native meter element as a row of slanted cells that change colour with the value.',
  behaviour: 'no-js',
  examples: [
    {
      id: 'levels',
      title: 'Good, borderline and critical',
      description:
        'Set `low`, `high` and `optimum`. The browser decides which band the value is in, and the colour follows.',
      html: `<div class="cyber-flex cyber-flex-col cyber-gap-sm">
  <div>
    <label class="cyber-flex cyber-justify-between" for="ice">ICE integrity <span class="cyber-font-mono">82%</span></label>
    <meter class="cyber-meter" id="ice" min="0" max="100" low="30" high="70" optimum="100" value="82">82%</meter>
  </div>
  <div>
    <label class="cyber-flex cyber-justify-between" for="coolant">Coolant <span class="cyber-font-mono">54%, low</span></label>
    <meter class="cyber-meter" id="coolant" min="0" max="100" low="30" high="70" optimum="100" value="54">54%</meter>
  </div>
  <div>
    <label class="cyber-flex cyber-justify-between" for="battery">Deck battery <span class="cyber-font-mono">14%, critical</span></label>
    <meter class="cyber-meter" id="battery" min="0" max="100" low="30" high="70" optimum="100" value="14">14%</meter>
  </div>
</div>`,
    },
    {
      id: 'sizes',
      title: 'Sizes',
      html: `<div class="cyber-flex cyber-flex-col cyber-gap-sm">
  <meter class="cyber-meter cyber-meter--sm" aria-label="Signal, 60%" max="100" value="60">60%</meter>
  <meter class="cyber-meter" aria-label="Signal, 60%" max="100" value="60">60%</meter>
  <meter class="cyber-meter cyber-meter--lg" aria-label="Signal, 60%" max="100" value="60">60%</meter>
</div>`,
    },
  ],
  accessibility: [
    '`<meter>` has the right role and value already. It needs a `<label>` or an `aria-label`.',
    'Print the number, and a word when it is bad ("low", "critical"). The colour alone does not reach everyone.',
    'A meter is a measurement: disk space, battery, a score. For a task that is running, use the progress bar.',
    'With forced colours the browser draws its own meter.',
  ],
};

const RATING_VALUES = [1, 2, 3, 4, 5];
const ratingItems = (name: string, checked: number) =>
  RATING_VALUES.map(
    (value) =>
      `  <label class="cyber-rating__item"><input type="radio" name="${name}" value="${value}" aria-label="${value} of 5"${value === checked ? ' checked' : ''}></label>`
  ).join('\n');
const ratingMarks = (on: number) =>
  RATING_VALUES.map(
    (value) =>
      `  <span class="cyber-rating__item${value <= on ? ' cyber-rating__item--on' : ''}"></span>`
  ).join('\n');

const rating: ModuleDoc = {
  slug: 'rating',
  name: 'Rating',
  summary: 'A row of radio buttons that light up to the chosen value, and a read-only version.',
  behaviour: 'no-js',
  examples: [
    {
      id: 'input',
      title: 'Rate something',
      description:
        'Native radio buttons in reading order. `:has()` fills every marker up to the checked one, and previews on hover.',
      html: `<fieldset class="cyber-rating">
  <legend class="cyber-rating__legend">Rate this ripperdoc</legend>
${ratingItems('ripperdoc', 4)}
</fieldset>`,
    },
    {
      id: 'readonly',
      title: 'Read-only',
      description:
        'The same markers without inputs. `cyber-rating__item--on` fills one, `--rating-color` sets the colour.',
      html: `<div class="cyber-flex cyber-items-center cyber-gap-sm">
  <span class="cyber-font-mono">Threat</span>
  <span class="cyber-rating" role="img" aria-label="Threat 3 of 5" style="--rating-color: var(--color-danger)">
${ratingMarks(3)
  .split('\n')
  .map((line) => `  ${line}`)
  .join('\n')}
  </span>
</div>`,
    },
    {
      id: 'disabled',
      title: 'Disabled',
      html: `<fieldset class="cyber-rating" disabled>
  <legend class="cyber-rating__legend">Rate after the job</legend>
${ratingItems('after-job', 0)}
</fieldset>`,
    },
  ],
  accessibility: [
    'The `<legend>` is the question and each radio needs a label such as "4 of 5".',
    'A radio group cannot be emptied again. Offer a "Clear" reset button when no rating is a valid answer.',
    'Read-only ratings are one image: `role="img"` and an `aria-label` with the value. Do not use disabled radios to show a score.',
  ],
  aria: [
    {
      attribute: 'aria-label',
      on: 'Each radio button',
      why: 'The markers are drawn, so the value needs words.',
    },
    {
      attribute: 'role="img"` + `aria-label',
      on: 'The read-only rating',
      why: 'Reads as "Threat 3 of 5" instead of five empty elements.',
    },
  ],
  keyboard: [
    { keys: 'Tab', action: 'Enters the group on the chosen value.' },
    { keys: 'Arrow keys', action: 'Move the choice up and down.' },
  ],
};

const file: ModuleDoc = {
  slug: 'file',
  name: 'File input',
  summary: 'The native file input with a shard-cut button, and a drop area that needs no script.',
  behaviour: 'no-js',
  examples: [
    {
      id: 'basic',
      title: 'File input',
      html: `<div class="cyber-field">
  <label class="cyber-field__label" for="intel">Intel package</label>
  <input class="cyber-file" type="file" id="intel" accept=".shard,.zip" aria-describedby="intel-hint">
  <p class="cyber-field__hint" id="intel-hint">One .shard or .zip file.</p>
</div>`,
    },
    {
      id: 'zone',
      title: 'Drop area',
      description:
        'Inside `cyber-file-zone` the input covers the whole area. Browsers accept files dropped on a native file input, so this works as it is.',
      html: `<div class="cyber-file-zone">
  <input class="cyber-file" type="file" id="shards" multiple aria-describedby="shards-hint">
  <label for="shards">Drop shards here</label>
  <p id="shards-hint">Any format, several at once.</p>
</div>`,
    },
    {
      id: 'states',
      title: 'Invalid and disabled',
      html: `<div class="cyber-flex cyber-flex-col cyber-gap-md">
  <div>
    <input class="cyber-file" type="file" aria-label="Signed contract" aria-invalid="true" aria-describedby="contract-error">
    <p class="cyber-field__error" id="contract-error">The contract is not signed. Add the signed copy.</p>
  </div>
  <input class="cyber-file" type="file" aria-label="Payout ledger" disabled>
</div>`,
    },
  ],
  accessibility: [
    'It stays the native control: the button, the chosen file name and the empty state are announced by the browser.',
    'The words in a drop area belong to a `<label>`, so they name the input too.',
    'Dropping is never the only way: the same area opens the file picker on click, Enter and Space.',
    'CSS cannot tell when a file is being dragged over the area. If you want that highlight, set a class from the `dragenter` and `dragleave` events.',
  ],
  keyboard: [
    {
      keys: 'Tab',
      action: 'Moves focus to the input. In a drop area the ring goes around all of it.',
    },
    { keys: 'Enter / Space', action: 'Opens the file picker.' },
  ],
};

const empty: ModuleDoc = {
  slug: 'empty',
  name: 'Empty state',
  summary: 'A radar with no contacts, for the moment a list, table or search has nothing to show.',
  behaviour: 'no-js',
  thumbnail: `<div class="cyber-empty" style="--space-xl: 1.25rem; --space-lg: 1rem">
  <span class="cyber-empty__icon">${icon('signal', 32)}</span>
  <p class="cyber-empty__title">No gigs in range</p>
</div>`,
  examples: [
    {
      id: 'basic',
      title: 'Nothing found',
      description: 'Say what is missing and why, then offer the next step.',
      html: `<div class="cyber-empty">
  <span class="cyber-empty__icon">${icon('signal', 32)}</span>
  <h3 class="cyber-empty__title">No gigs in range</h3>
  <p>No fixer is offering work within 2 km. Widen the scan, or stay put until the night shift logs on.</p>
  <button class="cyber-btn" type="button">Widen scan</button>
</div>`,
    },
  ],
  accessibility: [
    'The icon and the radar are decoration. The heading and the text carry the message.',
    'When a search empties the list while the user types, announce it: put `role="status"` on an element that is already in the page and write the message into it.',
    'Pick the heading level that fits the page. The class sets the look.',
  ],
};

const deck = (name: string, text: string, price: string, theme: string) =>
  `    <li class="cyber-carousel__slide">
      <article class="cyber-card" data-theme="${theme}">
        <div class="cyber-card__header"><h3 class="cyber-card__title">${name}</h3></div>
        <p class="cyber-card__body">${text}</p>
        <p class="cyber-card__footer cyber-font-mono">${price}</p>
      </article>
    </li>`;

const carousel: ModuleDoc = {
  slug: 'carousel',
  name: 'Carousel',
  summary:
    'A scroll-snap strip with native buttons and numbered markers where the browser has them.',
  behaviour: 'no-js',
  thumbnail: `<section class="cyber-carousel" style="--carousel-slide: 11rem" aria-label="Cyberdecks">
  <ul class="cyber-carousel__track" role="list">
    <li class="cyber-carousel__slide"><div class="cyber-card"><p class="cyber-card__title">Raven</p>€$ 2,100</div></li>
    <li class="cyber-carousel__slide"><div class="cyber-card" data-theme="ice"><p class="cyber-card__title">Fuyutsui</p>€$ 9,800</div></li>
  </ul>
</section>`,
  examples: [
    {
      id: 'basic',
      title: 'Cyberdecks',
      description:
        'Swipe, scroll, or focus the strip and use the arrow keys. Chrome and Edge 135 and later add the previous and next buttons and the numbered markers from CSS alone; other browsers show the scrollbar.',
      html: `<section class="cyber-carousel" aria-label="Cyberdecks on sale">
  <ul class="cyber-carousel__track" role="list" tabindex="0">
${[
  deck(
    'Raven Microcyber',
    'Four slots, passive cooling. A first deck that forgives.',
    '€$ 2,100',
    'cyan'
  ),
  deck('Tetratronic Rippler', 'Quickhacks upload 50% faster. Runs hot.', '€$ 5,400', 'amber'),
  deck('Biotech Sigma', 'Wetware bus, silent fans, one very jealous vendor.', '€$ 6,250', 'acid'),
  deck('Fuyutsui Tinkerer', 'Military cold plate. Survives black ICE once.', '€$ 9,800', 'ice'),
  deck('Netwatch Netdriver', 'Six slots, no warranty, no questions.', '€$ 14,000', 'scarlet'),
].join('\n')}
  </ul>
</section>`,
    },
    {
      id: 'full',
      title: 'One slide at a time',
      description:
        '`--carousel-slide` sets the slide width. `--carousel-prev` and `--carousel-next` translate the button names.',
      html: `<section class="cyber-carousel" aria-label="Avis des clients" lang="fr" style='--carousel-slide: 100%; --carousel-prev: "Précédent"; --carousel-next: "Suivant"'>
  <ul class="cyber-carousel__track" role="list" tabindex="0">
    <li class="cyber-carousel__slide"><blockquote class="cyber-hud">Livraison en neuf minutes, sous la pluie, sans poser de question.</blockquote></li>
    <li class="cyber-carousel__slide"><blockquote class="cyber-hud">Le meilleur ripperdoc de Kabuki. Il désinfecte.</blockquote></li>
    <li class="cyber-carousel__slide"><blockquote class="cyber-hud">Mon deck est revenu plus rapide et avec un autocollant.</blockquote></li>
  </ul>
</section>`,
    },
  ],
  accessibility: [
    'Nothing moves on its own. If you add autoplay, WCAG 2.2.2 asks for a pause control.',
    'Name the section with `aria-label` and keep the slides in a list, so their number is announced.',
    '`tabindex="0"` on the track lets the keyboard scroll it in browsers that do not focus scroll areas by themselves.',
    'Every slide stays in the page, reachable by scrolling, search and screen readers, with or without the native controls.',
  ],
  aria: [
    {
      attribute: 'aria-label',
      on: 'The `cyber-carousel` section',
      why: 'Names the region.',
    },
  ],
  keyboard: [
    {
      keys: 'Tab',
      action: 'Focuses the strip, and each native marker and button where the browser draws them.',
    },
    { keys: 'Arrow keys', action: 'Scroll the strip.' },
    { keys: 'Enter / Space', action: 'Presses a native button. Enter follows a marker.' },
  ],
};

export const CONTENT_DOCS: ModuleDoc[] = [
  avatar,
  chip,
  kbd,
  list,
  dl,
  timeline,
  code,
  meter,
  rating,
  file,
  empty,
  carousel,
];
