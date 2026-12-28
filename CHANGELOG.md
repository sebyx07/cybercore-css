# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html). What counts as public API: [docs/MIGRATION.md](docs/MIGRATION.md#what-10-promises).

Releases are cut by merging a `package.json` version bump: see [RELEASE.md](RELEASE.md). Each section below becomes that version's GitHub Release notes.

## [Unreleased]

## [1.1.0] - 2026-12-28

### Added

- **Chat** (`cyber-chat`): messages, notices, attachments, a typing signal and a composer. The log opens at the last message and stays there while new ones arrive, without a script.
- **Calendar** (`cyber-calendar`): a month on a real table. Radio buttons pick a day, two checkboxes a period, both without a script. Today, events, closed days and days of other months have a look of their own.
- **Tree** (`cyber-tree`): files and networks on nested lists and native `<details>`. `aria-current` lights the row and the trace that leads to it.
- **Gauge** (`cyber-gauge`): a dial from one number, `--gauge-value`. Three quarters of a circle, half or full, with ticks, warning and danger zones and three sizes.
- **Stat tiles** (`cyber-stat--tile`): a readout on a plate, with a unit, a place for a sparkline or a meter, and two more sizes. `cyber-stat-group` fits as many columns as there is room for. `cyber-stat__delta--good` and `--bad` set the colour apart from the arrow, for figures where down is good.
- **Three effects**, loaded on demand, outside the default stylesheet:
  - `cyber-warp`: transitions between two states or two pages of a site, as a warp, slice, wipe, power cut or interlace. Between pages Firefox changes at once.
  - `cyber-power-on`: any box, dialog or popover switches on like a tube.
  - `cyber-scroll-progress`: a reading bar for the page or one article, and a rail that lights up beside a section. With it comes `cyber-to-top`, a back-to-top button in a ring that fills up. No script.
- **Forms:**
  - `cyber-select--picker`: a native `<select>` whose list looks like the dropdown menu, with `cyber-select__hint` for a second fact about an option. Browsers that cannot draw it, such as Firefox, open their own list.
  - `cyber-input--code`: one input drawn as a cell for each character, for one-time codes and access keys.
  - `cyber-textarea--grow`: a textarea as high as its text, up to half the screen.
  - `cyber-range__scale`: marks and labels under a range slider, on a `<datalist>`.
  - `cyber-field--row`: label and hint on one side, the control on the other, stacked where there is no room.
- **Tables:** `cyber-table--pinned` keeps the first column in place, `cyber-table--selectable` lights a row whose first cell holds a checked box or radio button, `cyber-table--stacked` turns the rows into blocks where there is little room. `cyber-table__toggle` and `cyber-table__detail` open a row without a script. `--table-height` limits the height of the wrapper, `--table-top` puts a sticky header below a bar of the page, `--table-pin` is the width of a pinned column wider than 8rem.
- **Navigation without a script:** the mobile menu of `cyber-nav` opens with `popover` on the menu and `popovertarget` on the button.
- **Tabs without a script:** `cyber-tabs--radio`, also vertical. A tab that is a link takes its look from `aria-current="page"`.
- **Tooltips that nothing cuts off:** `popover="hint"` on the bubble and `interestfor` on its button. The bubble flips at the edge of the screen, and Esc closes it. Browsers without support show the tooltip as before.
- **Toasts:** `hidden` fades one out (Firefox hides it at once), and `popover="manual"` on a `cyber-toast-region` shows it over an open dialog.
- Accordion sections open and close with a moving height in Chrome, Edge and Safari. Dialogs and the menus of `<details>` dropdowns fade out in Chrome and Edge. Other browsers show and hide them at once, as before.
- `cyber-progress` also goes on a native `<progress>`.
- `cyber-skeleton--lines`, a whole paragraph in one element, and `cyber-skeleton--chart`, a bar chart.
- `cyber-code--wrap` folds long lines, `--code-start` sets the first line number.
- `cyber-breadcrumb--truncate` keeps a trail on one line, `cyber-pagination--collapse` a pagination on a phone.
- Disabled links and buttons in `cyber-sidebar` look disabled.
- Demo: a [comms page template](https://sebyx07.github.io/cybercore-css/templates/comms/) with chat, tree and calendar, also in `examples/templates/`.
- Demo: [`llms-full.txt`](https://sebyx07.github.io/cybercore-css/llms-full.txt), the whole reference for coding agents in one file, next to the index in `llms.txt`.

### Changed

- **Closed dropdown menus are `display: none`.** Before, they were only invisible. If CSS of your own opens a menu, for example on hover, it now has to set `display: block` as well. `cyber-dropdown--open`, `<details>` and `cyber-dropdown--css-only` need no change.
- The default stylesheet is larger, because the new components are in it: 37.7 KB gzipped, 29.9 KB before. If a class of your own is called `cyber-calendar`, `cyber-chat`, `cyber-gauge` or `cyber-tree`, rename it: the framework styles these names now.
- The page follows the text size set in the browser instead of fixing it at 16px. Nothing changes at the default setting.
- Skeletons are lighter. Their fill was the colour of a card, so without the sweep they could not be seen on one.
- Plain lines of a diff in `cyber-code` line up with the added and removed ones.
- HUD labels, dividers and empty states inside a card take the colour of the card behind them.
- The colour variants of `cyber-neon-border` flow, as the default one does.
- `cyber-dialog` keeps a margin to the edges of a phone screen.

### Fixed

- Cards, buttons, badges and other cut frames lost their right or bottom edge at some sizes in Firefox and Safari, and had faint edges in Chrome.
- `cyber-progress-circle` was always full in Firefox, whatever its value.
- Range sliders are filled up to the thumb without a script. Before, Chrome and Safari filled half of the track whatever the value was, unless the page set `--range-value`, which still works.
- Glitch text keeps its colour: cyan or magenta text no longer flashes white. Screen readers read it once, and it works inside a box with a background.
- Table rows that are selected or highlighted lost their colour on every second row of a striped table, and selected rows under the pointer.
- Rows showed through a sticky table header, and its line scrolled away. A link or button that takes the focus no longer ends up behind it.
- Wide tables were cut off on paper.
- Skeleton lines stacked without a gap no longer run into one block: `cyber-skeleton--text` and `cyber-skeleton--title` are drawn a little lower than their line. No box changes its size.
- A plain `<dialog>` without a class opens in the middle of the screen again.
- A closed dropdown of the script or `--css-only` form widened the page, or made the table or dialog around it scroll. A closed submenu inside an open one was visible.
- An input group shows the invalid, read-only, disabled, success and warning state of its control, and takes a textarea. It wraps before the control gets too narrow to type in.
- A link or `<code>` in `cyber-field__hint`, `cyber-field__error` or `cyber-field__success` split the text into columns.
- Browser validation (`:user-invalid`) also marks checkboxes, radios and file inputs.
- Fields filled in by the browser keep the colours of the framework, and a filled-in select keeps its arrow.
- With large text on a small screen, buttons, badges, status labels, chips and the brand of the navigation fold instead of leaving the screen, and attached buttons go below each other. At the usual text size nothing changes.
- Long words ran out of accordion titles, breadcrumbs, card headers, empty states, stacked description lists, the footer of the app shell and the labels of checkboxes, radios, switches and ratings. Long select values end in an ellipsis, and `cyber-btn--block` folds a long label.
- A heading inside an accordion's `<summary>` was drawn at full heading size.
- Right-to-left pages: commands in a terminal were reordered (`rm -rf /` read `/ rm -rf`), the indeterminate progress bar was out of sight half of the time, and the bar of a highlighted table row and the tint and arrow of the chosen command were on the wrong side.
- Forced colours: the menu button of the navigation was an empty box and the current link unmarked, dot and bar spinners were missing, sort arrows were squares, and selected table rows, active cards, focused and invalid fields looked like the others. Glitch and noise are off there.
- Items that span 2 or 3 columns no longer add a sliver of a column on narrow screens, nor does one that spans 3 in `cyber-grid--2`.
- Tab panels no longer fade in under reduced motion on pages that set `--duration-normal` themselves.
- `<pre><code>` with several lines is one box, and `cyber-code` without `cyber-code__line` no longer touches its frame.
- Firefox drew a stray line on some highlighted code lines and pressed toolbar buttons.
- A skip link that is also a button looks like one when focused.
- Animated noise stays inside its box, and the `cyber-typing` cursor on its line in grid and flex layouts.
- `cyber-boot` stays within three flashes a second, and the glitch hover effect no longer sticks after a tap.
- `cyber-bg-void-800` prints readable text.
- Demo: class names in the text no longer break in the middle, the sidebar shows the page you are on, and pages no longer jump while they load.

## [1.0.0] - 2026-12-22

### Added

- **Application components:** app shell whose menu needs no script (`cyber-app`), sidebar with nested groups and an icon rail (`cyber-sidebar`), toolbar (`cyber-toolbar`), stepper (`cyber-stepper`), segmented control (`cyber-segmented`).
- **Overlays:** drawer on native `<dialog>` (`cyber-drawer`), popover on the native `popover` attribute (`cyber-popover`), command palette (`cyber-command`).
- **Content components:** `cyber-avatar`, `cyber-chip`, `cyber-kbd`, `cyber-list`, `cyber-dl`, `cyber-timeline`, `cyber-code`, `cyber-empty`, `cyber-carousel`.
- **Form and data components:** `cyber-rating`, `cyber-file` with a drop area (`cyber-file-zone`), and `cyber-meter` on native `<meter>`.
- **Effects:** `cyber-beam`, `cyber-reveal` and `cyber-marquee`; loaded on demand, outside the default stylesheet: `cyber-typing`, `cyber-hologram`, `cyber-grid-floor` and `cyber-crt`.
- **Themes:** `violet`, `ice` and `scarlet` for `data-theme`.
- **Print stylesheet:** printed pages use dark ink on white, without glows, overlays and animation.
- `--cut-scale`: one token resizes every cut corner. 0 is square, 1 the default. Set on part of a page it resizes the components there, not the `--clip-*` tokens.
- `--app-sidebar` sets the width of the app shell's sidebar.
- Sass mixins `when-reduced-motion` and `when-more-contrast`, for rules that follow both the system setting and the attribute.
- `dist/cybercore.full.min.css`: one stylesheet with every component, effect and utility.
- `dist/modules/`: one stylesheet per component, effect and utility family, for pages that load only what they use.
- `cybercore-css/tailwind.css`: a Tailwind CSS v4 theme on the Cybercore tokens.
- `cybercore-css/classes` and `cybercore-css/tokens`: the types `CyberClass` and `CyberToken`, so TypeScript reports a misspelt class or token.
- `dist/vscode/`: VS Code custom data that completes token names and theme attributes.
- `dist/tokens.json`: the design tokens in the Design Tokens Community Group format.
- `dist/icons.svg` and `dist/icons/<name>.svg`: the icons as a sprite and as single files, for pages without JavaScript.
- Demo: a [theme builder](https://sebyx07.github.io/cybercore-css/theme-builder/) with live contrast checks and shareable links, five [page templates](https://sebyx07.github.io/cybercore-css/templates/) (also in `examples/templates/`), site search with Ctrl/Cmd+K, and an editor on every example. The theme builder checks text, tints and control edges against every surface they touch, and exports the font link its theme needs.
- Documentation: [what each file in `dist/` is for](https://github.com/sebyx07/cybercore-css/blob/v1.0.0/docs/DISTRIBUTION.md) and [how to move from 0.4 to 1.0](https://github.com/sebyx07/cybercore-css/blob/v1.0.0/docs/MIGRATION.md).

### Changed

- The default stylesheet is larger, because the new components and three of the effects are in it: 30.0 KB gzipped, 22.1 KB before.
- Neon border, holo card, scanlines and progress stripes take about half the painting work.
- `--cyber-cyan-800` is lighter (`#007880`). It was darker than `--cyber-cyan-900`.
- Muted text is lighter and `--cyber-void-200`, the elevated surface, slightly darker, so muted, magenta and scarlet text reach 4.5:1 on every surface.
- `--color-border-strong` is lighter, so the edges of inputs, switches and dialogs reach 3:1 on every surface.
- The `--color-*-soft` tokens are opaque: mixed into the page colour instead of `transparent`.
- `hidden` hides any element, also one with a class that sets `display`.
- Long dropdown menus scroll instead of leaving the screen.
- Read-only fields keep the full border colour, so their edge reaches 3:1. The start edge stays dashed.
- Small component text follows `--text-xs` exactly. Before, it never got below 11px.
- A word wider than its box breaks instead of widening the page.
- Links without a class take `--color-link`, the accent. No rule read that token before.
- Development uses bun (`bin/setup` installs it). Using the package is unchanged.

### Fixed

- `cyber-transition`, `cyber-transition-fast` and `cyber-transition-slow` never animated, because their duration was set to a value that is not a time.
- `createSpriteSheet()` dropped each icon's stroke attributes, so sprite icons were drawn as black shapes.
- `renderIcon()`, `renderIconDef()` and `renderIconRef()` escape `aria-label`, `className` and `color`, and `getIconDataUri()` its colour. Before, a quote in one of them could break out of the attribute.
- `double-check` was missing from `ICON_LIST`, `getAllIconNames()` and the icon counts. `cybercore-css/icons/individual` now exports it as `DoubleCheckIcon`.
- `import 'cybercore-css'` type-checks under TypeScript 6.
- `cybercore.min.css` pasted into a `<style>` tag, or joined to another file, lost its tokens: it started with a byte order mark.
- Background blur was missing from the minified build in Safari 16.2 to 17 (`-webkit-backdrop-filter`).
- Text on a tint of its own colour (badges, alerts, tabs, code) reaches 4.5:1 in every theme and on every surface.
- Parts of fields, terminals, tables, skeletons and effects stayed cyan under another `data-theme`.
- `--scanline-opacity` and `--noise-opacity` had no effect, and `cyber-scanlines--scroll` did not move.
- `data-motion="reduce"` and `data-contrast="high"` were ignored on the element that carries them, and `data-motion` on `<html>` did not stop smooth scrolling.
- Under reduced motion, cards, checkboxes, navigation links and accordions still moved when a page set its own `--duration-*`.
- A tooltip closed when the pointer crossed the gap to it.
- `--glow-intensity` scales every glow. Before, most components ignored it, so 0 did not turn them off, and high contrast did not dim them.
- Links in tables reach 4.5:1 in every row, table colour and theme.
- `cyber-accordion__item` and other elements lost their focus ring and colours without the block around them.
- `registerIcon()` accepts any name, also `__proto__`.
- `renderIconRef()` finds icons with a percent sign in their name.
- Icons with a mask, filter or gradient of their own are drawn with it from `createSpriteSheet()`. Before, Chromium and Safari left it out.
- `createSpriteSheet()` keeps a `transform` on the `<svg>` of an icon, and attributes written in capitals.
- `--font-orbitron` had no effect on `cyber-stat__value` and `cyber-nav__brand`.
- Dialogs: a `<form>` around the body stopped the body from scrolling.
- Menus and tooltips in a card, toolbar or alert opened below the next one.
- Badges, dialogs, toolbars, alerts and toasts inside a card or alert inherited its bar, scanlines or border colour.
- Scanlines and other patterns were drawn unevenly in Firefox.
- Printed pages lost fills, glyphs and the hidden part of scrolling boxes.
- `getIcon()` and the render functions took names such as `constructor` for icons, `color` and `size` could add CSS declarations, and an icon without a label could be announced as "undefined".
- `getIconDataUri()` works in a `url()` without quotes, and `createSpriteSheet()` accepts files that start with an XML declaration.

## [0.4.0] - 2026-11-23

### Added

- **New components:** switch (`cyber-switch`), toast (`cyber-toast`), accordion (`cyber-accordion`, on native `<details>`), tooltip (`cyber-tooltip`), breadcrumb (`cyber-breadcrumb`), pagination (`cyber-pagination`) and HUD frame (`cyber-hud`, `cyber-stat`, `cyber-divider`).
- **Native dialog:** `cyber-dialog` styles `<dialog>`, so a modal gets its focus trap, Esc handling and inert page from the browser.
- **Forms:** radio (`cyber-radio`), range (`cyber-range`), sizes and colour variants for inputs, selects and textareas, validation states (`--error`, `--success`, `--warning`, `aria-invalid`), `cyber-field__hint`, `cyber-field__error`, `cyber-field__success`.
- `cyber-input-group` and `cyber-input-group__addon` (#6, thanks @ctrisciuzzi).
- **Buttons:** `cyber-btn--chrome`, `cyber-btn--icon`, `cyber-btn--block`, `cyber-btn--loading`, `cyber-btn-group`.
- **Cards:** `cyber-card__body`, `cyber-card__footer`, `cyber-card__subtitle`, and the `--flat`, `--compact`, `--glow`, `--active`, `--scanlines` modifiers.
- **Alerts:** `cyber-alert__body`, `cyber-alert__actions`, `cyber-alert__close`, `cyber-alert--info`.
- Colour variants for tables, dropdowns, checkboxes and terminals; `cyber-table--sticky`; `cyber-dropdown__header` and `cyber-dropdown__item--danger`; a collapsible mobile menu for `cyber-nav`.
- **Semantic tokens:** `--color-accent` (with `-light`, `-dark`, `-soft`, `-muted`), `--color-success`, `--color-warning`, `--color-danger`, `--color-info`, more `--color-bg-*`, `--color-text-*` and `--color-border-*` roles, `--focus-ring-*`, `--control-height-*`, `--clip-*`, `--glow-intensity`.
- **Palette:** full 100 to 900 scales for every hue, derived from the 500 shade with `color-mix()`, so overriding one anchor retints the scale; new `acid`, `amber` and `violet` hues.
- **Themes:** accent themes with `data-theme` (`cyan`, `magenta`, `acid`, `amber`), on the page or on any subtree; `data-contrast="high"` and `data-motion="reduce"` to force the high-contrast and reduced-motion behaviour.
- **Sass API:** `cybercore-css/scss/abstracts` exposes the token maps and mixins (breakpoints, container queries, `font-face`) without emitting CSS.
- [`llms.txt`](llms.txt): a class and token reference for AI coding tools.

### Changed

- **Accessibility:** every interactive component has one visible `:focus-visible` ring that the cut corners no longer clip; contrast raised to WCAG AA across colour variants; `prefers-contrast: more` and Windows forced-colors mode are supported; hover styles apply only where a real pointer exists.
- **Reduced motion:** duration tokens collapse to `0ms` under `prefers-reduced-motion: reduce`, and every looping animation is stopped.
- Components read tokens with a literal fallback, so a single Sass module renders when loaded on its own.
- State is styled from ARIA attributes as well as classes: `aria-selected`, `aria-expanded`, `aria-current`, `aria-disabled`, `aria-busy`, `aria-invalid`, `aria-pressed`.
- Spacing and type scales are fluid (`clamp()`).
- Browser support is now stated as what the CSS needs: Chrome and Edge 111, Firefox 121, Safari 16.2 (`color-mix()`, cascade layers, `:has()`).
- The demo site is rebuilt: one page per component with copy-ready markup, ARIA and keyboard notes, real URLs instead of hash routes (old `#/…` links redirect), and a CDN snippet with a Subresource Integrity hash.
- The project is maintained by [developerz.ai](https://developerz.ai): pull requests are reviewed and merged by its agent once CI is green. See [CONTRIBUTING.md](CONTRIBUTING.md).
- Releases are published from CI with npm trusted publishing and provenance when the version in `package.json` changes on `main`. The package is no longer mirrored to GitHub Packages.
- Development needs Node 24 (`.nvmrc`). Using the package needs no Node at all.

### Fixed

- Icon spin animation no longer wobbles off-centre (#5, thanks @chadol27).
- `cyber-nav__link` is `inline-block`, so its padding and underline line up (#7, thanks @ctrisciuzzi).
- The demo's utilities page shows the optional utility styles (#3, thanks @mountainash).
- Sass imports documented in the README now resolve (`cybercore-css/scss/components/buttons`; the old `cybercore-css/components/buttons` never did).

## [0.3.0] - 2026-01-14

### Changed

- Icon system reorganised into per-category definition modules (`cybercore-css/icons/defs/<category>`), with more than 20 icons redrawn or fixed.

## [0.2.6] - 2026-01-14

### Fixed

- Mobile layout of the icon grid and of tables.
- README images and the CDN section.

## [0.2.0] - 2026-01-14

### Added

- **Cyber Icons System** - 153 cyberpunk-themed SVG icons
  - 10 icon categories: navigation, actions, media, communication, data,
    security, tech, files, status, social
  - 4 style variants: outline, solid, duotone, glitch
  - Full TypeScript support with type definitions
  - Tree-shakeable individual icon imports
  - Utility functions: `renderIcon()`, `getIcon()`, `iconExists()`,
    `createSpriteSheet()`
  - Data URI support for CSS backgrounds
  - Icon validation and testing infrastructure

- **Icon Documentation**
  - Interactive icon browser in demo site
  - Full API documentation
  - Usage examples for all import patterns

### Changed

- Updated README with icon system documentation
- Added `cybercore-css/icons` and `cybercore-css/icons/individual` exports to
  package.json

## [0.1.0] - 2026-01-13

### Added

- Initial release of CYBERCORE CSS framework
- **Core System**
  - CSS custom properties for theming (cyan, magenta, yellow, green accent
    colors)
  - CSS `@layer` cascade management (reset, base, theme, components, utilities)
  - Dark-first design optimized for cyberpunk aesthetics
  - `prefers-reduced-motion` support throughout

- **Components**
  - Buttons (`.cyber-btn`) with color variants and ghost/outline styles
  - Cards (`.cyber-card`) with interactive and holographic variants
  - Form inputs (`.cyber-input`, `.cyber-select`, `.cyber-checkbox`)
  - Terminal component (`.cyber-terminal`) with typing animation
  - Modal dialogs (`.cyber-modal`)
  - Badges and alerts
  - Tables with cyberpunk styling
  - Progress bars and spinners
  - Tabs and navigation
  - Skeleton loading states

- **Effects**
  - Glitch text effect (`.cyber-glitch`)
  - Neon border glow (`.cyber-neon-border`)
  - Scanlines overlay (`.cyber-scanlines`)
  - Noise texture (`.cyber-noise`)
  - Datastream animation (`.cyber-datastream`)

- **Utilities**
  - Display and visibility helpers
  - Flexbox and grid utilities
  - Spacing scale (margin, padding)
  - Text utilities (colors, alignment, sizing)
  - Animation utilities
  - Accessibility helpers (`.cyber-sr-only`, `.cyber-focus-visible`)

- **Documentation**
  - Comprehensive README with installation and usage examples
  - Interactive demo site with component showcase
  - SCSS source files for customization

### Browser Support

- Chrome 105+
- Firefox 121+
- Safari 15.4+
- Edge 105+
