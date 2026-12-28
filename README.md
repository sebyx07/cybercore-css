# CYBERCORE CSS

[![Maintained by developerz.ai](https://img.shields.io/badge/maintained%20by-developerz.ai-6f42c1?style=for-the-badge)](https://developerz.ai)

[![CI](https://github.com/sebyx07/cybercore-css/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sebyx07/cybercore-css/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/cybercore-css)](https://www.npmjs.com/package/cybercore-css)
[![gzip size](https://img.badgesize.io/https:/cdn.jsdelivr.net/npm/cybercore-css/dist/cybercore.min.css?compression=gzip&label=gzip)](https://cdn.jsdelivr.net/npm/cybercore-css/dist/cybercore.min.css)
[![License: MIT](https://img.shields.io/npm/l/cybercore-css)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/cybercore-css)](https://www.npmjs.com/package/cybercore-css)
[![jsDelivr hits](https://img.shields.io/jsdelivr/npm/hm/cybercore-css)](https://www.jsdelivr.com/package/npm/cybercore-css)

A cyberpunk design framework in one stylesheet: components, effects, design tokens and SVG icons. It ships no JavaScript and needs no build step, so it works with any framework or with none.

[![The Cybercore CSS demo: a neon "deck status" panel with a terminal, progress bars and badges, built only from framework classes](assets/hero.png)](https://sebyx07.github.io/cybercore-css/)

Add one tag:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/cybercore-css@1.1.0/dist/cybercore.min.css"
/>
```

Then put classes on plain HTML:

```html
<main class="cyber-p-lg">
  <h1 class="cyber-glitch cyber-mb-md" data-text="System online">System online</h1>

  <div class="cyber-card">
    <div class="cyber-card__header">
      <span class="cyber-card__title">Uplink</span>
      <span class="cyber-badge cyber-badge--green">Online</span>
    </div>
    <p class="cyber-mb-md">Relay 04 answers in 12 ms.</p>
    <button class="cyber-btn" type="button">Run diagnostics</button>
    <button class="cyber-btn cyber-btn--magenta" type="button">Purge</button>
  </div>
</main>
```

**[Live demo and docs](https://sebyx07.github.io/cybercore-css/)** · [Components](https://sebyx07.github.io/cybercore-css/components/) · [Effects](https://sebyx07.github.io/cybercore-css/effects/) · [Icons](https://sebyx07.github.io/cybercore-css/icons/) · [Page templates](https://sebyx07.github.io/cybercore-css/templates/) · [Theme builder](https://sebyx07.github.io/cybercore-css/theme-builder/)

**New in 1.1:** chat, calendar, tree, gauge and stat tiles; page transitions, power-on and scroll progress effects; selects with a styled list and one-time code fields; tables with rows that open, select and stack; tabs and a mobile menu that need no script. [Changelog](CHANGELOG.md)

Every class is `cyber-<block>`, `cyber-<block>__<element>` or `cyber-<block>--<modifier>`. Colour modifiers mean the same everywhere: `--magenta` is danger, `--yellow` warning, `--green` success; without one you get the accent colour, cyan by default.

- **Nothing to run.** Zero JavaScript, zero runtime dependencies. State comes from native HTML and ARIA attributes.
- **Your CSS wins.** The framework sits in cascade layers, so a plain rule of yours beats it without `!important`.
- **Themeable.** Colours, sizes, durations and glows are CSS custom properties. Override one and everything that reads it follows.
- **Accessible.** Focus rings, WCAG AA contrast, reduced motion, high contrast and forced colours are handled in the framework.
- **Stable.** Classes and tokens are public API: nothing is renamed or removed outside a major release.
- **Ready for coding agents.** [`llms.txt`](llms.txt) is the reference in one file: rules, markup, classes and tokens.

## Install

<details open>
<summary><b>CDN</b></summary>

Use the tag above. Pin the version, so a new release never changes your page under you. The same file is on unpkg: `https://unpkg.com/cybercore-css@1.1.0/dist/cybercore.min.css`. The [getting started page](https://sebyx07.github.io/cybercore-css/docs/) prints the tag with a Subresource Integrity hash.

</details>

<details open>
<summary><b>npm, bun, pnpm</b></summary>

```bash
npm install cybercore-css
```

```bash
bun add cybercore-css
```

```bash
pnpm add cybercore-css
```

```js
// any entry file your bundler reads
import 'cybercore-css';
```

</details>

<details>
<summary><b>Per-module CSS</b>: load only what a page uses</summary>

From version 1.0.0. `core` has the tokens, themes, reset and element defaults. Add one file per component, effect or utility family:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/cybercore-css@1.1.0/dist/modules/core.min.css"
/>
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/cybercore-css@1.1.0/dist/modules/components/buttons.min.css"
/>
```

</details>

<details>
<summary><b>Tailwind CSS v4</b></summary>

```css
@layer reset, base, theme, components, utilities;
@import 'cybercore-css';
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);
@import 'cybercore-css/tailwind.css';
```

Utilities such as `bg-cyber-cyan-500`, `text-cyber-accent` and `shadow-glow-magenta` then read the Cybercore tokens. Details: [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md#tailwind-css-v4).

</details>

<details>
<summary><b>Sass</b></summary>

```scss
// Vite, webpack and other bundlers that read package exports
@use 'cybercore-css';
```

```scss
// or the core (layers, tokens, themes, reset) plus only the modules a page uses
@use 'cybercore-css/scss/core';
@use 'cybercore-css/scss/components/buttons';
@use 'cybercore-css/scss/effects/glitch';
```

```scss
// Plain Sass CLI: sass --pkg-importer=node
@use 'pkg:cybercore-css';
```

</details>

<details>
<summary><b>Fonts</b> (optional)</summary>

No fonts are bundled; the fallback is the system's. For the look in the picture, load Orbitron, Rajdhani, Exo 2 and JetBrains Mono:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Exo+2:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Rajdhani:wght@400;500;600;700&display=swap"
  rel="stylesheet"
/>
```

</details>

Coming from 0.4? See [docs/MIGRATION.md](docs/MIGRATION.md).

## What is in it

### Components

Each one has a page with live variants, markup to copy, and the ARIA attributes and keys it expects.

- **Forms:** [Buttons](https://sebyx07.github.io/cybercore-css/components/buttons/), [Inputs](https://sebyx07.github.io/cybercore-css/components/inputs/), [Switch](https://sebyx07.github.io/cybercore-css/components/switch/), [Segmented control](https://sebyx07.github.io/cybercore-css/components/segmented/), [File input](https://sebyx07.github.io/cybercore-css/components/file/), [Rating](https://sebyx07.github.io/cybercore-css/components/rating/), [Calendar](https://sebyx07.github.io/cybercore-css/components/calendar/)
- **Content:** [Cards](https://sebyx07.github.io/cybercore-css/components/cards/), [Badges](https://sebyx07.github.io/cybercore-css/components/badges/), [Chip](https://sebyx07.github.io/cybercore-css/components/chip/), [Avatar](https://sebyx07.github.io/cybercore-css/components/avatar/), [Kbd](https://sebyx07.github.io/cybercore-css/components/kbd/), [Accordion](https://sebyx07.github.io/cybercore-css/components/accordion/), [Carousel](https://sebyx07.github.io/cybercore-css/components/carousel/), [Empty state](https://sebyx07.github.io/cybercore-css/components/empty/)
- **Data:** [Tables](https://sebyx07.github.io/cybercore-css/components/tables/), [List](https://sebyx07.github.io/cybercore-css/components/list/), [Definition list](https://sebyx07.github.io/cybercore-css/components/dl/), [Tree](https://sebyx07.github.io/cybercore-css/components/tree/), [Timeline](https://sebyx07.github.io/cybercore-css/components/timeline/), [Stepper](https://sebyx07.github.io/cybercore-css/components/stepper/), [Meter](https://sebyx07.github.io/cybercore-css/components/meter/), [Gauge](https://sebyx07.github.io/cybercore-css/components/gauge/), [Stat](https://sebyx07.github.io/cybercore-css/components/stat/), [HUD](https://sebyx07.github.io/cybercore-css/components/hud/), [Code](https://sebyx07.github.io/cybercore-css/components/code/), [Terminal](https://sebyx07.github.io/cybercore-css/components/terminal/)
- **Feedback:** [Alerts](https://sebyx07.github.io/cybercore-css/components/alerts/), [Toast](https://sebyx07.github.io/cybercore-css/components/toast/), [Progress](https://sebyx07.github.io/cybercore-css/components/progress/), [Spinner](https://sebyx07.github.io/cybercore-css/components/spinner/), [Skeleton](https://sebyx07.github.io/cybercore-css/components/skeleton/), [Tooltip](https://sebyx07.github.io/cybercore-css/components/tooltip/)
- **Overlays:** [Modal and dialog](https://sebyx07.github.io/cybercore-css/components/modal/), [Drawer](https://sebyx07.github.io/cybercore-css/components/drawer/), [Popover](https://sebyx07.github.io/cybercore-css/components/popover/), [Dropdown](https://sebyx07.github.io/cybercore-css/components/dropdown/), [Command palette](https://sebyx07.github.io/cybercore-css/components/command/)
- **Navigation:** [Nav](https://sebyx07.github.io/cybercore-css/components/nav/), [Tabs](https://sebyx07.github.io/cybercore-css/components/tabs/), [Breadcrumb](https://sebyx07.github.io/cybercore-css/components/breadcrumb/), [Pagination](https://sebyx07.github.io/cybercore-css/components/pagination/)
- **Applications:** [App shell](https://sebyx07.github.io/cybercore-css/components/app/), [Sidebar](https://sebyx07.github.io/cybercore-css/components/sidebar/), [Toolbar](https://sebyx07.github.io/cybercore-css/components/toolbar/), [Chat](https://sebyx07.github.io/cybercore-css/components/chat/)

Most need no script. Toast, the command palette, the toolbar's arrow keys and tabs with ARIA tab roles need a few lines from your page, and a dialog or drawer needs one to open in browsers without `command` on buttons. The demo pages show them.

### Effects

- **In the default stylesheet:** [Glitch](https://sebyx07.github.io/cybercore-css/effects/glitch/), [Neon border](https://sebyx07.github.io/cybercore-css/effects/neon-border/), [Beam](https://sebyx07.github.io/cybercore-css/effects/beam/), [Scanlines](https://sebyx07.github.io/cybercore-css/effects/scanlines/), [Noise](https://sebyx07.github.io/cybercore-css/effects/noise/), [Datastream](https://sebyx07.github.io/cybercore-css/effects/datastream/), [Scroll reveal](https://sebyx07.github.io/cybercore-css/effects/reveal/), [Marquee](https://sebyx07.github.io/cybercore-css/effects/marquee/)
- **Loaded on demand:** [Typing](https://sebyx07.github.io/cybercore-css/effects/typing/), [Hologram](https://sebyx07.github.io/cybercore-css/effects/hologram/), [Grid floor](https://sebyx07.github.io/cybercore-css/effects/grid-floor/), [CRT](https://sebyx07.github.io/cybercore-css/effects/crt/), [Power on](https://sebyx07.github.io/cybercore-css/effects/power-on/), [Warp](https://sebyx07.github.io/cybercore-css/effects/warp/) (page transitions), [Scroll progress](https://sebyx07.github.io/cybercore-css/effects/scroll-progress/)

All are decorative, never block clicks, and stand still under reduced motion.

### Utilities

[Display, flex, grid, spacing, text, accessibility and animation helpers](https://sebyx07.github.io/cybercore-css/utilities/) on the same tokens as the components. More families (position, sizing, layout, backgrounds, borders, shadows, filters, transforms, transitions, interactivity) are loaded on demand. Reference: [docs/UTILITIES.md](docs/UTILITIES.md).

### Icons

[150+ SVG icons](https://sebyx07.github.io/cybercore-css/icons/) in ten categories and up to four variants (outline, solid, duotone, glitch). As a function that returns the markup, bundling only the icons you import:

```js
import { renderIconDef } from 'cybercore-css/icons';
import { terminal } from 'cybercore-css/icons/defs/tech';

const svg = renderIconDef(terminal, { size: 24, 'aria-label': 'Open terminal' });
```

Without JavaScript, use the sprite `dist/icons.svg` or the single files `dist/icons/<name>.svg`. API: [src/icons/README.md](src/icons/README.md).

### Files in the package

| File                               | What it is for                                        |
| ---------------------------------- | ----------------------------------------------------- |
| `dist/cybercore.min.css`           | The default stylesheet                                |
| `dist/cybercore.full.min.css`      | The same plus every on-demand effect and utility      |
| `dist/modules/`                    | One stylesheet per component, effect, utility family  |
| `dist/tailwind.css`                | Tailwind CSS v4 theme on the Cybercore tokens         |
| `dist/icons.svg`, `dist/icons/`    | Icon sprite and single icon files                     |
| `dist/classes.d.ts`, `tokens.d.ts` | `CyberClass` and `CyberToken` types: typos fail `tsc` |
| `dist/vscode/`                     | Token and attribute completion for VS Code            |
| `dist/tokens.json`                 | Design tokens for Style Dictionary and Figma tools    |
| `src/scss/`                        | The Sass sources                                      |

How to use each: [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).

## Theming

Switch the accent with an attribute, on the page or on one section. Built in: `cyan` (default), `magenta`, `acid`, `amber`, `violet`, `ice` and `scarlet`.

```html
<html data-theme="violet">
  <section data-theme="acid">…</section>
</html>
```

Or override the tokens in your own stylesheet, globally or on any subtree:

```css
:root {
  --color-accent: #00ffaa;
  --color-accent-light: #8cffd8; /* focus rings, hovered links */
  --color-accent-dark: #008a5c;
  --glow-intensity: 0.5; /* dims every glow */
  --font-display: 'Orbitron', sans-serif;
}

.dense {
  --space-md: 1rem;
}
```

The [theme builder](https://sebyx07.github.io/cybercore-css/theme-builder/) does this on live components, checks the contrast and gives you the CSS. All tokens: [Theming and tokens](https://sebyx07.github.io/cybercore-css/docs/theming/).

Styles live in cascade layers (`reset, base, theme, components, utilities`), so any rule you write outside a layer wins, whatever its specificity:

```css
.cyber-btn {
  letter-spacing: 0.2em;
}
```

`data-contrast="high"` and `data-motion="reduce"` force the high-contrast and reduced-motion behaviour that otherwise follows the user's system settings. Cybercore is dark by design, with no light palette; printed pages switch to dark ink on white.

## Accessibility

Cybercore CSS aims at WCAG 2.2 level AA for what a stylesheet controls:

- **Contrast.** Text meets 4.5:1 and large text, control boundaries and focus rings meet 3:1, in every colour variant.
- **Focus.** Every interactive component shows a visible `:focus-visible` ring that the cut corners and overlays never clip.
- **Reduced motion.** Under `prefers-reduced-motion: reduce` transitions become instant and glitch, flicker, scanline and loading animations stop. Nothing flashes more than three times a second.
- **High contrast and forced colours.** `prefers-contrast: more` raises text and border contrast and dims glows; Windows forced-colors mode keeps controls and states visible.
- **No colour-only meaning.** States are carried by text, shape or position as well as colour.
- **Semantics stay yours.** The framework styles native elements and ARIA attributes (`aria-selected`, `aria-expanded`, `aria-current`, `aria-disabled`) and each demo page documents the roles and keys a component expects. A stylesheet cannot add them for you.

Found a contrast, focus or motion problem? That is a bug: please [open an issue](https://github.com/sebyx07/cybercore-css/issues/new/choose).

## Browser support

| Browser         | Version |
| --------------- | ------- |
| Chrome and Edge | 111+    |
| Firefox         | 121+    |
| Safari          | 16.2+   |

The floor comes from cascade layers, `color-mix()` and `:has()`. Newer features (`popover`, anchor positioning, `@starting-style`, scroll-driven animation, view transitions, selects with a styled list) are enhancements: without them a component still works, in a plainer form. Where `popover` is missing (Safari before 17, Firefox before 125), a popover is a plain panel in the page and its button does nothing.

## AI agents

**This project is maintained by [developerz.ai](https://developerz.ai).** Its maintainer agent triages issues, reviews every pull request, merges its own and the dependency bots' once CI passes (a maintainer merges the rest), and opens release pull requests. The policy is in [`.dz/maintainer/maintainer.yml`](.dz/maintainer/maintainer.yml). Breaking changes and major releases stay with the owner.

- **Using Cybercore CSS in your project?** Point your agent at [`llms.txt`](llms.txt), the reference in one file: rules, markup, classes and tokens. The site serves the same file as [`llms-full.txt`](https://sebyx07.github.io/cybercore-css/llms-full.txt), next to a short index, [`llms.txt`](https://sebyx07.github.io/cybercore-css/llms.txt). Paste this into your project's `CLAUDE.md` / `AGENTS.md`:
  ```markdown
  ## Cybercore CSS

  UI is styled with the cybercore-css framework (`cyber-*` classes, `--cyber-*` tokens). Before writing
  markup read https://raw.githubusercontent.com/sebyx07/cybercore-css/main/llms.txt and use only classes listed there.
  ```
- **Working on this repo?** [`CLAUDE.md`](CLAUDE.md) holds the agent instructions (`AGENTS.md` points at the same file): commands, layout, invariants, how to verify a change. Design rules are in [`src/scss/CLAUDE.md`](src/scss/CLAUDE.md); Claude Code skills and reviewer agents live in `.claude/`.

## Contributing

Bug reports and pull requests are welcome, small ones included. [CONTRIBUTING.md](CONTRIBUTING.md) has the setup, the checks and how pull requests get merged; [CHANGELOG.md](CHANGELOG.md) has what changed; security reports go through [SECURITY.md](SECURITY.md).

```bash
bin/setup     # install
bin/dev       # demo site with hot reload
bin/check     # the same gate CI runs
```

### Contributors

Thank you to everyone who has sent a fix or a feature:

- [@mountainash](https://github.com/mountainash): optional utility styles in the demo ([#3](https://github.com/sebyx07/cybercore-css/pull/3))
- [@chadol27](https://github.com/chadol27): centred the icon spin animation ([#5](https://github.com/sebyx07/cybercore-css/pull/5))
- [@ctrisciuzzi](https://github.com/ctrisciuzzi): `cyber-input-group` and its addon ([#6](https://github.com/sebyx07/cybercore-css/pull/6)), `cyber-nav__link` fix ([#7](https://github.com/sebyx07/cybercore-css/pull/7))

[![Contributors](https://contrib.rocks/image?repo=sebyx07/cybercore-css)](https://github.com/sebyx07/cybercore-css/graphs/contributors)

## Related

- **[cybercore-charts](https://github.com/sebyx07/cybercore-charts)**: zero-dependency SVG charts in the same cyberpunk look, built to sit next to these components. [Demo](https://sebyx07.github.io/cybercore-charts).

## License

[MIT](LICENSE)

## Star history

[![Star History Chart](https://api.star-history.com/svg?repos=sebyx07/cybercore-css&type=Date)](https://star-history.com/#sebyx07/cybercore-css&Date)
