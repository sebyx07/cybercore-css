# Distribution files

What `dist/` holds next to the default bundle, `cybercore.css`. `scripts/build-artifacts.ts` generates every file below from the Sass sources and the icon registry; edit those, never the output.

| File                                                                                      | For                                                  |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| [`cybercore.full.min.css`](#everything-in-one-file)                                       | One `<link>` with every effect and utility           |
| [`modules/core.min.css`, `modules/<group>/<name>.min.css`](#only-the-modules-a-page-uses) | Pages that load only what they use                   |
| [`icons.svg`, `icons/<name>.svg`](#icons)                                                 | The outline icons without JavaScript                 |
| [`tailwind.css`](#tailwind-css-v4)                                                        | Tailwind CSS v4 projects                             |
| [`classes.d.ts`, `tokens.d.ts`](#typescript)                                              | Class and token names checked by TypeScript          |
| [`vscode/*.json`](#vs-code)                                                               | Token and attribute completion in VS Code            |
| [`tokens.json`](#design-tools)                                                            | Style Dictionary, Figma and other design token tools |

## Everything in one file

The default bundle leaves out seven effects (typing, hologram, grid floor, CRT, power-on, scroll progress, warp) and the larger utility families (position, sizing, borders, filters, …). This file has them all. Load it instead of the default one.

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/cybercore-css@1/dist/cybercore.full.min.css"
/>
```

## Warnings from Lightning CSS

Vite 8 minifies with Lightning CSS, which does not know the carousel's `::scroll-button` and `::scroll-marker` yet and warns about them. The rules arrive in the output unchanged; the warnings are safe to ignore.

## Only the modules a page uses

`core` has the tokens, the themes, the reset and the element defaults; every page needs it. Add one file per component, effect or utility family. The names are the files in `src/scss/components`, `effects` and `utilities`. Drawer and command also need `components/modal`, a popover menu needs `components/dropdown`, and `cyber-sr-only` is in `utilities/accessibility`.

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/cybercore-css@1/dist/modules/core.min.css"
/>
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/cybercore-css@1/dist/modules/components/buttons.min.css"
/>
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/cybercore-css@1/dist/modules/utilities/spacing.min.css"
/>
```

Every file declares the layer order, so utilities beat components whichever file loads first. Between two modules of the same layer, the later `<link>` wins when an element carries classes of both; the bundle's order is the one in `src/scss/abstracts/_manifest.scss`.

## Icons

`icons.svg` has one `<symbol id="cyber-icon-<name>">` per icon. The icon takes the text colour and the size of the `<svg>` around it.

```html
<button class="cyber-btn">
  <svg class="cyber-icon cyber-icon--md" aria-hidden="true">
    <use href="/icons.svg#cyber-icon-terminal" />
  </svg>
  Run
</button>
```

Browsers do not load `<use>` from another origin: serve the file from your own site, not from a CDN. With a bundler:

```js
import sprite from 'cybercore-css/icons.svg';

const icon = `<svg class="cyber-icon cyber-icon--md" aria-hidden="true"><use href="${sprite}#cyber-icon-terminal" /></svg>`;
```

A single icon file works as a mask, which keeps it in the text colour. In an `<img>` it is black.

```css
.terminal-icon {
  display: inline-block;
  inline-size: 1em;
  block-size: 1em;
  background: currentColor;
  mask: url('/icons/terminal.svg') center / contain no-repeat;
}
```

## Tailwind CSS v4

`tailwind.css` is an `@theme` that points Tailwind's theme variables at the Cybercore tokens. Tailwind stays your dependency, not this package's.

```css
@layer reset, base, theme, components, utilities;
@import 'cybercore-css';
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);
@import 'cybercore-css/tailwind.css';
```

Keep the `@layer` line first: without it Tailwind's order wins and the Cybercore reset overrides the components. The two Tailwind imports leave out Preflight because `core` has its own reset. To keep Preflight, import `tailwindcss` on the second line and `cybercore-css` on the third.

| Token                | Utility                                                                        |
| -------------------- | ------------------------------------------------------------------------------ |
| Palette              | `bg-cyber-cyan-500`, `border-cyber-magenta-700/50`                             |
| Semantic colours     | `bg-cyber-accent`, `text-cyber-text-muted`: the token name after `--color-`    |
| Spacing              | `p-cyber-md`, `gap-cyber-sm`                                                   |
| Glows                | `shadow-glow-cyan`, `text-shadow-glow-magenta`                                 |
| Type, radius, easing | Tailwind's own names: `text-sm`, `font-display`, `rounded-cyber`, `ease-cyber` |
| Everything else      | `z-(--z-modal)`, `duration-(--duration-fast)`                                  |

`text-*`, `font-*`, `leading-*`, `tracking-*`, `rounded-*` and `ease-*` take the Cybercore scale where both libraries have the step. They share custom property names (`--text-sm`, `--radius-md`), so without this file Tailwind's defaults would change every Cybercore component. The utilities read the tokens at runtime: `data-theme` and your overrides apply.

## TypeScript

```ts
import type { CyberClass } from 'cybercore-css/classes';
import type { CyberToken } from 'cybercore-css/tokens';

export const cx = (...names: CyberClass[]) => names.join(' ');
cx('cyber-btn', 'cyber-btn--magenta'); // a misspelt class is a compile error

export const setToken = (name: CyberToken, value: string) =>
  document.documentElement.style.setProperty(name, value);
```

`CyberClass` is every class. `CyberBundleClass` is what `cybercore.css` has; `CyberExtraClass` needs `cybercore.full.min.css` or the class's own module. These imports are types only: use `import type`.

`import 'cybercore-css'` type-checks without help. For the other stylesheets (`cybercore-css/dist/…`) your bundler decides what an import gives you, so its types apply; Vite's are in `vite/client`. Without any, TypeScript 6 wants a line of your own in a `.d.ts` file: `declare module '*.css';`.

## VS Code

In the workspace's `.vscode/settings.json`:

```json
{
  "css.customData": ["./node_modules/cybercore-css/dist/vscode/css-custom-data.json"],
  "html.customData": ["./node_modules/cybercore-css/dist/vscode/html-custom-data.json"]
}
```

In CSS, the token names complete where you set one (`:root { --color-accent: … }`), with a description and the resolved value there and on hover. In HTML, `data-theme`, `data-contrast`, `data-motion` and `data-glow` complete with their values.

VS Code does not use custom data inside `var()`. The [CSS Variable Autocomplete](https://marketplace.visualstudio.com/items?itemName=vunguyentuan.vscode-css-variables) extension covers that: add `node_modules/cybercore-css/dist/cybercore.css` to its `cssVariables.lookupFiles`.

## Design tools

`tokens.json` follows the Design Tokens Community Group format, [version 2025.10](https://www.designtokens.org/tr/2025.10/format/). `--cyber-cyan-500` is `cyber.cyan.500`, `--color-accent-light` is `color.accent-light`.

```js
import StyleDictionary from 'style-dictionary';

const dictionary = new StyleDictionary({
  source: ['node_modules/cybercore-css/dist/tokens.json'],
  platforms: {
    css: {
      transformGroup: 'css',
      buildPath: 'build/',
      files: [{ destination: 'tokens.css', format: 'css/variables' }],
    },
  },
});
await dictionary.buildAllPlatforms();
```

What the format cannot say:

- A fluid size is its largest value, the one a wide screen gets. `$extensions` has the `clamp()`.
- `color-mix()` steps are resolved to sRGB for the default theme.
- Letter spacing is a number, in em.
- `--radius-cyber` has four radii and no type; it is listed in the file's root `$extensions`.
