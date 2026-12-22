# Cyber Icons

150+ SVG icons on a 24 × 24 grid, drawn with a 1.5 stroke in the text colour. They come in up to four variants: outline (default), solid, duotone and glitch. Browse and copy them at https://sebyx07.github.io/cybercore-css/icons/.

## Without JavaScript

Copy the markup of an icon from the page above and paste it inline, or use the files in the package's `dist/` directory (outline variant). Serve them from your own site: browsers do not load `<use>` from another origin.

```html
<!-- one sprite, one <symbol> per icon -->
<svg class="cyber-icon cyber-icon--md" aria-hidden="true">
  <use href="/icons.svg#cyber-icon-terminal" />
</svg>
```

A single file works as a mask, which keeps it in the text colour. In an `<img>` or as a background it is black.

```css
.terminal-icon {
  display: inline-block;
  inline-size: 1em;
  block-size: 1em;
  background: currentColor;
  mask: url('/icons/terminal.svg') center / contain no-repeat;
}
```

Classes from the stylesheet: `cyber-icon`, sizes `cyber-icon--sm` (1rem) `cyber-icon--md` (1.5rem) `cyber-icon--lg` (2rem) `cyber-icon--xl` (3rem), colours `cyber-icon--cyan` `cyber-icon--magenta` `cyber-icon--yellow` `cyber-icon--green`, motion `cyber-icon--spin` `cyber-icon--pulse` `cyber-icon--glitch`.

An icon next to text is decoration: `aria-hidden="true"`. An icon on its own needs a name: `role="img"` and `aria-label` on it, or `aria-label` on the button around it.

## With a bundler

The modules are TypeScript sources, so they need a bundler that compiles them. Vite does. Next.js does with `transpilePackages: ['cybercore-css']`. TypeScript needs `"moduleResolution": "bundler"`; with `nodenext`, use the files in `dist/` instead.

```ts
import { renderIcon } from 'cybercore-css/icons';

// decoration
const icon = renderIcon('terminal', { size: 24, color: 'cyan' });
// an icon that stands alone
const named = renderIcon('terminal', { size: 24, 'aria-label': 'Open terminal' });
```

`renderIcon` finds an icon by name, so the bundle holds all of them. To ship only the icons you use, import their definitions:

```ts
import { renderIconDef } from 'cybercore-css/icons';
import { arrowUp } from 'cybercore-css/icons/defs/navigation';
import { terminal } from 'cybercore-css/icons/defs/tech';

const icon = renderIconDef(terminal, { size: 24, variant: 'solid' });
const raw = arrowUp.svg; // the SVG string as drawn
```

The export is the icon's name in camel case: `git-branch` is `gitBranch`, in the module of its category.

### React

```tsx
import { renderIcon, type IconProps } from 'cybercore-css/icons';

export function Icon({ name, ...options }: IconProps) {
  return <span dangerouslySetInnerHTML={{ __html: renderIcon(name, options) }} />;
}

export const Status = () => <Icon name="shield" size={32} color="magenta" aria-label="Protected" />;
```

### Vue

```vue
<script setup>
import { computed } from 'vue';
import { renderIcon } from 'cybercore-css/icons';

const props = defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 24 },
});
const html = computed(() => renderIcon(props.name, { size: props.size }));
</script>

<template>
  <span v-html="html"></span>
</template>
```

### Svelte

```svelte
<script>
  import { renderIcon } from 'cybercore-css/icons';

  let { name, size = 24 } = $props();
</script>

{@html renderIcon(name, { size })}
```

### Many icons on one page

Put the sprite in the document once and refer to it:

```ts
import { createSpriteSheet, renderIconRef } from 'cybercore-css/icons';

document.body.insertAdjacentHTML('beforeend', createSpriteSheet());
const icon = renderIconRef('terminal', { size: 24 });
```

None of these functions sanitizes an SVG: with `registerIcon()`, register only SVG you trust. `getIcon()` and `getIconSvg()` return it as it is. `renderIcon()` and `renderIconDef()` remove comments and what stands around the `<svg>`, and add attributes to it. `createSpriteSheet()` also drops the attributes of the `<svg>` that do not draw, event handlers among them, and keeps everything inside it, scripts and handlers too. It moves a `transform` of the `<svg>` to the drawing: a `translate()` then counts in the units of the `viewBox`, not in pixels, and what turns out of the box is cut off. It does not read `transform-origin`, and it needs a `viewBox` to find the centre at every size. For anything else, put the `transform` on a `<g>` inside the icon.

## API

All from `cybercore-css/icons`.

| Function                        | Returns                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| `renderIcon(name, options?)`    | The icon as an HTML string, or `''` and a console warning when there is no such name |
| `renderIconDef(icon, options?)` | The same from an imported definition. Tree-shakeable                                 |
| `renderIconRef(name, options?)` | An `<svg>` that points at the sprite                                                 |
| `createSpriteSheet()`           | The sprite, all icons, outline variant                                               |
| `getIcon(name, variant?)`       | The raw SVG string, or `null`                                                        |
| `getIconSvg(icon, variant?)`    | The raw SVG string of a definition. Tree-shakeable                                   |
| `getIconDataUri(name, color?)`  | A `data:` URI for CSS, or `null`                                                     |
| `iconExists(name)`              | Whether there is an icon with this name                                              |
| `getVariants(name)`             | The variants an icon has. A missing variant falls back to the outline                |
| `getAllIconNames()`             | Every name                                                                           |
| `getIconsByCategory(category)`  | Name, description and tags of each icon in a category                                |

Options of the render functions:

| Option        | Values                                                                                               | Default                     |
| ------------- | ---------------------------------------------------------------------------------------------------- | --------------------------- |
| `size`        | `16`, `20`, `24`, `32`, `48`, `64` (pixels)                                                          | `24`                        |
| `color`       | `'cyan'`, `'magenta'`, `'yellow'`, `'green'`, `'current'`                                            | `'current'`                 |
| `variant`     | `'outline'`, `'solid'`, `'duotone'`, `'glitch'`. Not in `renderIconRef()`: the sprite holds outlines | `'outline'`                 |
| `className`   | More classes for the `<svg>`                                                                         | none                        |
| `aria-label`  | The name; also sets `role="img"`                                                                     | none                        |
| `aria-hidden` | Hide it from assistive technology                                                                    | `true` without `aria-label` |

`aria-label`, `className` and `color` are escaped: pass plain text.

`cybercore-css/icons/individual` exports raw strings (`TerminalIcon`). It stays for existing code and loads every icon.

## Categories

| Category        | Examples                                 |
| --------------- | ---------------------------------------- |
| `navigation`    | arrow-up, chevron-right, home, menu      |
| `actions`       | search, edit, delete, copy, download     |
| `media`         | play, pause, volume-high, camera         |
| `communication` | bell, message, mail, send                |
| `data`          | chart-bar, database, calendar, clock     |
| `security`      | lock, key, shield, eye, user             |
| `tech`          | terminal, code, chip, server, git-branch |
| `files`         | file, folder, clipboard, attachment      |
| `status`        | info, warning, error, success, loading   |
| `social`        | heart, star, thumbs-up, bookmark         |

## Adding an icon

1. Copy `defs/_template.ts` to `defs/<category>/<icon-name>.ts` and export it from that category's `index.ts`. The registry collects it from there.
2. Add its name, description and tags to `icon-list.ts`, and a raw export to `individual.ts`.
3. Run `bun run validate:icons` and `bunx vitest run tests/icons.test.ts`.

What an icon looks like:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <polyline points="4 17 10 11 4 5" />
  <line x1="12" y1="19" x2="20" y2="19" />
</svg>
```

- Exactly these attributes on the `<svg>`. A name ending in `-filled` uses `fill="currentColor" stroke="none"` instead.
- Readable at 16 px first. Check it at 16, 24, 32 and 48 px.
- Simple geometry with a cut corner, a gap or a dot as the accent. No gradients.
- No `style`, no script or `on*` attribute, no raster image, no text, no external reference: people inject these strings into their pages.
