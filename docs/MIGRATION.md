# From 0.4 to 1.0

No class or token is renamed or removed, and the layer order and the supported browsers are the same. Change the version in your `<link>` tag, or run `npm install cybercore-css@1`. Your markup stays as it is.

## What looks different

### Transitions now run

`cyber-transition`, `cyber-transition-fast` and `cyber-transition-slow` did nothing in 0.4: their duration was not a valid time. They now take 300, 150 and 500 ms, and 0 under reduced motion. To keep an element still, remove the class, or turn all of them off:

```css
.cyber-transition,
.cyber-transition-fast,
.cyber-transition-slow {
  transition: none;
}
```

### Printed pages are dark ink on white

0.4 printed its screen colours: pale text on white paper, because browsers leave backgrounds out. 1.0 prints black text without glows, overlays and animation. There is no switch for it. Your own print rules win as long as they are outside a layer:

```css
@media print {
  :root {
    --color-accent: #b8003f;
  }
}
```

### Themes and preferences reach further

- Field and terminal prompts, table scroll shadows, skeletons, `cyber-datastream` and the glitch heading follow `data-theme`. They stayed cyan in 0.4.
- `--scanline-opacity` and `--noise-opacity` now work. High contrast sets both to 0, so it hides these overlays.
- `--glow-intensity` now reaches every component. If you set it, or use high contrast, glows of cards, dialogs, inputs and others get smaller too.
- `data-motion="reduce"` and `data-contrast="high"` also work on the element that carries them, not only on what is inside it. Reduced motion stops the hover glitch too.
- `--font-orbitron` sets the font of `cyber-stat__value` and `cyber-nav__brand`. They named the font directly in 0.4.

### Small colour changes

Muted, magenta and scarlet text now reach 4.5:1 on every surface, and the edges of controls 3:1. For that:

- `--color-text-muted` is lighter: 32% of `--cyber-chrome-400` mixed into `--cyber-chrome-500`. To go back, set it to `var(--cyber-chrome-500)`.
- `--color-border-strong` is lighter: 24% of `--cyber-chrome-500` mixed into `--cyber-chrome-600`. To go back, set it to `var(--cyber-chrome-600)`.
- `--cyber-void-200` is `#1d1f2c`, was `#1f2230`. It feeds `--color-bg-elevated` and `--color-border-subtle`.
- `--color-success-soft`, `--color-warning-soft`, `--color-danger-soft`, `--color-info-soft` and `--color-accent-soft` are opaque: 13% of the hue mixed into `--color-bg-primary`. If you lay one over a picture or another surface, use `color-mix(in srgb, var(--color-danger) 13%, transparent)` there.
- `--cyber-cyan-800` is `#007880`, 60% of `--cyber-cyan-500` instead of 45%. It was darker than `--cyber-cyan-900`. No component uses it.

Badges, `cyber-status`, tab badges and selected or highlighted table rows are opaque for the same reason. You see it where one lies on a picture or a coloured surface.

### `hidden` always hides

`[hidden]` wins over component and utility classes that set `display`. If a script shows an element by adding a class, let it remove the attribute as well.

### Long dropdown menus scroll

A `cyber-dropdown__menu` taller than the screen scrolls inside itself, so content that reaches out of a menu is cut off. A menu with a submenu or a tooltip does not scroll while it has at most eight items (four in a popover) and the screen is at least 36rem high. In a longer menu, or on a lower screen, they open inside the scrolling box and can be cut off at its edge. Labels of more than two lines need a shorter menu.

### Plain links follow the accent

Links without a class take `--color-link`, which is the accent, and `--color-link-hover`. In 0.4 no rule read these tokens, and links kept the browser's colour. To get it back:

```css
a:not([class]) {
  color: revert;
}
```

In badges, terminal titles and holograms they take the colour of the text around them. Links in the body of a table take `--color-link-hover`. If you set `--color-link`, set both.

### Long words break

`body` sets `overflow-wrap: break-word`, so a long word no longer widens the page. To turn it off, set `overflow-wrap: normal`.

### Fonts and small text

- Stat values and the navigation brand read `--font-orbitron` only. If you set `--font-display` to another font and do not load Orbitron, set `--font-orbitron` too.
- If you set `--text-xs` below 11px, labels, badges and hints now follow it. Keep it at `0.6875rem` or more.

### Read-only fields

They have the same border colour as other fields. For the fainter one of 0.4:

```css
.cyber-input[readonly],
.cyber-textarea[readonly] {
  --input-border: var(--color-border-default);
}
```

### Overlay effects

`cyber-scanlines--scroll` moves, `cyber-scanlines--flicker` no longer fades the lines almost away, and the holo card moves in small steps, which halves its cost.

### New names

`violet`, `ice` and `scarlet` are now built-in values of `data-theme`. If your own theme has one of these names, rename it, or set `--color-accent`, `--color-accent-light` and `--color-accent-dark` in it.

The framework now also styles these blocks: `cyber-app`, `cyber-avatar`, `cyber-beam`, `cyber-carousel`, `cyber-chip`, `cyber-code`, `cyber-command`, `cyber-crt`, `cyber-dl`, `cyber-drawer`, `cyber-empty`, `cyber-file`, `cyber-grid-floor`, `cyber-hologram`, `cyber-kbd`, `cyber-list`, `cyber-marquee`, `cyber-meter`, `cyber-popover`, `cyber-rating`, `cyber-reveal`, `cyber-segmented`, `cyber-sidebar`, `cyber-stepper`, `cyber-timeline`, `cyber-toolbar`, `cyber-typing`. If you gave one of these names to a class of your own, rename yours: your rules still win, but properties you do not set now come from the framework.

The new components make the default stylesheet larger. To load less, take [one file per module](DISTRIBUTION.md#only-the-modules-a-page-uses).

## If you restyle tooltips

`.cyber-tooltip[data-tooltip]::after` draws its edge with `outline`. Its border is transparent and as wide as the gap to the trigger, so the tooltip stays open while the pointer crosses. Change `--tooltip-color`, `outline-color` or `background-color`, not `border` or `box-shadow`.

## Sass

The mixin `motion-safe` is gone from `components/_kit.scss`, which is internal. Use `when-reduced-motion` from `cybercore-css/scss/abstracts`.

## Icon helpers

- `renderIcon()`, `renderIconDef()` and `renderIconRef()` escape `aria-label`, `className` and `color`. Pass plain text: a label you escaped yourself now shows `&amp;`.
- `createSpriteSheet()` keeps each icon's stroke. Icons that were black shapes are now line drawings in the text colour. Drop any `fill` or `stroke` you set to work around it.

## TypeScript

`import 'cybercore-css'` type-checks without help. Delete a `declare module 'cybercore-css'` of your own if you have one.

The package declares no default export, because most bundlers give plain CSS none. If you need the text of the stylesheet, use the import your bundler has for it, in Vite `import css from 'cybercore-css/dist/cybercore.min.css?inline'`.

## What 1.0 promises

Until 2.0, these keep their names and their meaning:

- every `cyber-*` class, every token on `:root` and the component properties listed in [`llms.txt`](../llms.txt),
- the `data-theme`, `data-contrast` and `data-motion` attributes and their values,
- the cascade layers and their order: `reset, base, theme, components, utilities`,
- the import paths of the package (CSS, Sass modules, icons, types) and the files in `dist/`,
- the browser floor: Chrome and Edge 111, Firefox 121, Safari 16.2.

A minor release adds, a patch release fixes. A change of a default that restyles existing pages waits for a major release. Before a release, `bin/api-diff` compares its classes and tokens with the version on npm.

Not covered: the markup of the demo site, keyframe names, the bytes of the minified files. If you use a Subresource Integrity hash, pin the exact version.
