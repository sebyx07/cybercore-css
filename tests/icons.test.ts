/**
 * Cyber Icons Test Suite
 * Validates icon registry, structure, and rendering
 */

import { join } from 'node:path';

import * as sass from 'sass';
import { describe, it, expect, vi } from 'vitest';

import { SCSS } from '../scripts/artifacts/sources.ts';
import {
  icons,
  getIcon,
  getIconDefinition,
  getIconSvg,
  getVariants,
  hasVariant,
  registerIcon,
  renderIcon,
  renderIconDef,
  renderIconRef,
  iconExists,
  getRegisteredIcons,
  createSpriteSheet,
  getIconDataUri,
  ICON_LIST,
  getIconCount,
  getAllIconNames,
} from '../src/icons';
import * as individual from '../src/icons/individual';

describe('Icon Registry', () => {
  it('should have icons registered', () => {
    const registered = getRegisteredIcons();
    expect(registered.length).toBeGreaterThan(0);
  });

  it('should have valid icon definitions', () => {
    Object.entries(icons).forEach(([name, def]) => {
      expect(def.name).toBe(name);
      expect(def.svg).toBeDefined();
      expect(def.svg).toContain('<svg');
      expect(def.svg).toContain('</svg>');
      expect(def.category).toBeDefined();
      expect(def.description).toBeDefined();
      expect(Array.isArray(def.tags)).toBe(true);
    });
  });

  it('should check icon existence correctly', () => {
    expect(iconExists('chip')).toBe(true);
    expect(iconExists('terminal')).toBe(true);
    expect(iconExists('nonexistent-icon-xyz')).toBe(false);
  });

  it('should return null for nonexistent icons', () => {
    expect(getIcon('nonexistent-icon-xyz')).toBeNull();
  });

  // The registry is a plain object, which inherits members of its own
  it.each(['constructor', 'toString', '__proto__'])('has no icon named %s', (name) => {
    expect(iconExists(name)).toBe(false);
    expect(getIconDefinition(name)).toBeUndefined();
    expect(getIcon(name)).toBeNull();
    expect(getVariants(name)).toEqual([]);
    expect(hasVariant(name, 'outline')).toBe(false);
  });

  it('falls back to the outline for a variant that does not exist', () => {
    const chip = icons['chip']!;
    for (const variant of ['constructor', 'nope'] as never[]) {
      expect(hasVariant('chip', variant)).toBe(false);
      expect(getIcon('chip', variant)).toBe(chip.svg);
      expect(getIconSvg(chip, variant)).toBe(chip.svg);
      expect(renderIcon('chip', { variant })).toContain('<svg class="cyber-icon ');
    }
  });
});

describe('Icon SVG Structure', () => {
  it('should have proper SVG attributes', () => {
    Object.values(icons).forEach((def) => {
      const svg = def.svg;

      // Must have viewBox
      expect(svg).toMatch(/viewBox="0 0 24 24"/);

      // Must use currentColor for theming
      expect(svg).toContain('currentColor');

      // Must have xmlns
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');

      // Should be stroke-based OR filled (for -filled variants like heart-filled)
      const isStrokeBased = svg.includes('fill="none"') && svg.includes('stroke="currentColor"');
      const isFilled = svg.includes('fill="currentColor"');
      expect(isStrokeBased || isFilled).toBe(true);
    });
  });

  it('should have consistent stroke width or be a filled icon', () => {
    Object.values(icons).forEach((def) => {
      // Icons should either use 1.5 stroke width OR be filled icons (no stroke)
      const hasStroke = def.svg.includes('stroke-width="1.5"');
      const isFilled =
        def.svg.includes('fill="currentColor"') && !def.svg.includes('stroke="currentColor"');
      expect(hasStroke || isFilled).toBe(true);
    });
  });

  it('should not contain inline styles', () => {
    Object.values(icons).forEach((def) => {
      // SVG source should not have inline style attributes
      // (styles are added by renderIcon)
      expect(def.svg).not.toMatch(/style="/);
    });
  });

  it('should not contain script tags', () => {
    Object.values(icons).forEach((def) => {
      expect(def.svg.toLowerCase()).not.toContain('<script');
      expect(def.svg.toLowerCase()).not.toContain('javascript:');
      expect(def.svg.toLowerCase()).not.toContain('onclick');
      expect(def.svg.toLowerCase()).not.toContain('onerror');
    });
  });
});

describe('Icon Rendering', () => {
  it('should render icon with default options', () => {
    const html = renderIcon('chip');
    expect(html).toContain('class="cyber-icon cyber-icon--chip"');
    expect(html).toContain('width: 24px');
    expect(html).toContain('height: 24px');
    expect(html).toContain('aria-hidden="true"');
  });

  it('should render icon with custom size', () => {
    const html = renderIcon('chip', { size: 32 });
    expect(html).toContain('width: 32px');
    expect(html).toContain('height: 32px');
  });

  it('should render icon with color', () => {
    const html = renderIcon('chip', { color: 'cyan' });
    expect(html).toContain('var(--cyber-cyan-500');
  });

  it('should render icon with custom class', () => {
    const html = renderIcon('chip', { className: 'my-custom-class' });
    expect(html).toContain('my-custom-class');
  });

  it('should render icon with aria-label', () => {
    const html = renderIcon('chip', { 'aria-label': 'Processor icon' });
    expect(html).toContain('aria-label="Processor icon"');
    expect(html).toContain('role="img"');
    expect(html).not.toContain('aria-hidden');
  });

  it.each([
    ['renderIcon', (options: object) => renderIcon('chip', options)],
    ['renderIconDef', (options: object) => renderIconDef(icons['chip']!, options)],
    ['renderIconRef', (options: object) => renderIconRef('chip', options)],
  ])('%s escapes the strings it is given', (_name, render) => {
    const hostile = '"><img src=x onerror=alert(1)>';
    for (const option of ['aria-label', 'className', 'color']) {
      const html = render({ [option]: hostile });
      expect(html, option).not.toContain('<img');
      expect(html, option).toContain('&quot;&gt;&lt;img');
    }
    expect(render({ 'aria-label': 'Save & "quit"' })).toContain(
      'aria-label="Save &amp; &quot;quit&quot;"'
    );
  });

  it.each([
    ['renderIcon', (options: object) => renderIcon('chip', options)],
    ['renderIconRef', (options: object) => renderIconRef('chip', options)],
  ])('%s writes a size and a colour, and no other declaration', (_name, render) => {
    const styleOf = (options: object) => render(options).match(/style="([^"]*)"/)?.[1];
    const plain = 'width: 24px; height: 24px; color: currentColor;';

    expect(styleOf({ color: 'red; position: fixed; inset: 0' })).toBe(
      'width: 24px; height: 24px; color: red;'
    );
    for (const size of ['1px; position: fixed', NaN, null, undefined]) {
      expect(styleOf({ size }), String(size)).toBe(plain);
    }
    for (const color of [null, undefined, '', 'toString']) {
      expect(styleOf({ color }), String(color)).not.toMatch(/null|undefined|function/);
    }
    expect(styleOf({ size: '32' })).toContain('width: 32px');
  });

  it('is named by its label or hidden, never announced as "undefined"', () => {
    for (const options of [{}, { 'aria-hidden': false }, { 'aria-label': '' }]) {
      const html = renderIcon('chip', options);
      expect(html).toContain('aria-hidden="true"');
      expect(html).not.toContain('aria-label');
    }
    expect(renderIcon('chip', { 'aria-hidden': true, 'aria-label': 'Chip' })).not.toContain(
      'aria-label'
    );
  });

  it('falls back to the colours of the framework when its stylesheet is not there', () => {
    const { css } = sass.compile(join(SCSS, 'cybercore.scss'));
    for (const color of ['cyan', 'magenta', 'yellow', 'green'] as const) {
      const token = css.match(new RegExp(`--cyber-${color}-500: (#[0-9a-f]{6})`))?.[1];
      expect(token).toBeDefined();
      expect(renderIcon('chip', { color })).toContain(`var(--cyber-${color}-500, ${token})`);
    }
  });

  it('should return empty string for nonexistent icon', () => {
    const html = renderIcon('nonexistent-icon-xyz');
    expect(html).toBe('');
  });
});

describe('Sprite Sheet', () => {
  it('should generate valid sprite sheet', () => {
    const sprite = createSpriteSheet();
    expect(sprite).toContain('<svg');
    // In an <svg> with `display: none`, Chromium and Safari draw no mask, filter or gradient
    expect(sprite).toMatch(/^<svg [^>]*width="0" height="0" style="position: absolute;"/);
    expect(sprite).not.toContain('display: none');

    // Should have symbols for each icon
    Object.keys(icons).forEach((name) => {
      expect(sprite).toContain(`id="cyber-icon-${name}"`);
    });
  });

  // A <use> inherits nothing from the icon's own <svg>: without these on the symbol, a stroke
  // icon is drawn with the default black fill and no stroke.
  it('keeps the drawing attributes of every icon on its symbol', () => {
    const attributesOf = (tag: string) =>
      [...tag.matchAll(/([\w-]+)="([^"]*)"/g)]
        .filter(([, key]) => !['id', 'xmlns', 'width', 'height'].includes(key ?? ''))
        .map(([pair]) => pair)
        .sort();
    const sprite = createSpriteSheet();
    for (const [name, { svg }] of Object.entries(icons)) {
      const symbol = sprite.match(new RegExp(`<symbol id="cyber-icon-${name}"[^>]*>`))?.[0] ?? '';
      const own = svg.match(/<svg[^>]*>/)?.[0] ?? '';
      expect(attributesOf(symbol), name).toEqual(attributesOf(own));
      expect(attributesOf(symbol).join(' '), name).toContain('viewBox="0 0 24 24"');
    }
  });
});

describe('A registered icon', () => {
  // What a drawing program exports, under a name nobody checked
  const name = 'my "icon"';
  const svg =
    '<?xml version="1.0"?>\n<!-- made by hand -->\n<svg xmlns="http://www.w3.org/2000/svg" id="Layer_1" viewBox="0 0 24 24"><path d="M0 0h9"/></svg>\n<!-- end -->\n';

  it('becomes one symbol of the sprite, which renderIconRef() points at', () => {
    registerIcon({ name, svg, category: 'tech', description: '', tags: [] });
    try {
      const symbol = createSpriteSheet().split('</symbol>').at(-2)?.trim();
      expect(symbol).toBe(
        '<symbol id="cyber-icon-my &quot;icon&quot;" viewBox="0 0 24 24"><path d="M0 0h9"/>'
      );
      expect(renderIconRef(name)).toContain('href="#cyber-icon-my &quot;icon&quot;"');
      expect(renderIcon(name)).toMatch(/^<svg class="cyber-icon /);
    } finally {
      delete icons[name];
    }
  });
});

describe('The sprite', () => {
  const symbolOf = (svg: string) => {
    registerIcon({ name: 'from-outside', svg, category: 'tech', description: '', tags: [] });
    try {
      return /<symbol id="cyber-icon-from-outside"(.*)>x<\/symbol>/.exec(createSpriteSheet())?.[1];
    } finally {
      delete icons['from-outside'];
    }
  };

  it('takes over what draws the icon from its <svg>, and nothing that runs or restyles', () => {
    const drawing = `viewBox="0 0 24 24" fill='none' stroke-width="2" xml:space="preserve" style="fill-rule:evenodd"`;
    expect(
      symbolOf(`<svg onload="alert(1)" ${drawing} class="a" ONCLICK='b()' tabindex="0">x</svg>`)
    ).toBe(` ${drawing}`);
    expect(symbolOf('<svg/onload=alert(1) viewBox="0 0 9 9">x</svg>')).toBe(' viewBox="0 0 9 9"');
  });

  // SVG 2, "presentation attributes", without the obsolete ones: those an element inherits, and
  // those that act on the drawing as a whole
  it.each(
    `clip-path clip-rule color color-interpolation color-interpolation-filters color-rendering
    direction dominant-baseline fill fill-opacity fill-rule filter font-family font-size
    font-size-adjust font-stretch font-style font-variant font-weight image-rendering letter-spacing
    marker-end marker-mid marker-start mask opacity overflow paint-order shape-rendering stroke
    stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit
    stroke-opacity stroke-width text-anchor text-decoration text-rendering visibility white-space
    word-spacing writing-mode`.split(/\s+/)
  )('keeps %s', (attribute) => {
    expect(symbolOf(`<svg ${attribute}="url(#a)">x</svg>`)).toBe(` ${attribute}="url(#a)"`);
  });

  it('leaves out what does nothing for the drawing, or something else on a <symbol>', () => {
    const others = ['cursor', 'pointer-events', 'display', 'transform-origin', 'x', 'd'];
    const attributes = others.map((name) => `${name}="1"`).join(' ');
    expect(symbolOf(`<svg ${attributes} data-fill="red">x</svg>`)).toBe('');
  });

  it('takes attributes in capitals, as HTML does', () => {
    expect(symbolOf('<svg VIEWBOX="0 0 9 9" STROKE="red" ONLOAD="alert(1)">x</svg>')).toBe(
      ' VIEWBOX="0 0 9 9" STROKE="red"'
    );
  });

  // On an <svg> it turns the drawing around its centre, on a <symbol> around its corner
  it.each([
    ['viewBox="0 0 24 24"', '12 12', '-12 -12'],
    ['viewBox="-10,-10 20 40"', '0 10', '0 -10'],
    ['fill="none"', '12 12', '-12 -12'],
  ])('turns the drawing of an <svg %s transform> around its centre', (attribute, to, back) => {
    const svg = `<svg ${attribute} transform='rotate(90)'><path d="M0 0h9"/></svg>`;
    registerIcon({ name: 'turned', svg, category: 'tech', description: '', tags: [] });
    try {
      expect(createSpriteSheet()).toContain(
        `<symbol id="cyber-icon-turned" ${attribute}><g transform="translate(${to})"><g transform='rotate(90)'><g transform="translate(${back})"><path d="M0 0h9"/></g></g></g></symbol>`
      );
    } finally {
      delete icons['turned'];
    }
  });

  it('survives a start tag of many megabytes, and one that never ends', () => {
    const blank = ' '.repeat(32 * 1024 * 1024);
    expect(symbolOf(`<svg fill="none"${blank}>x</svg>`)).toBe(' fill="none"');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(symbolOf('<svg fill="none>x</svg>')).toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('takes values without quotes, and a very long one in no time', () => {
    expect(symbolOf('<svg fill=none data-a=b stroke = red>x</svg>')).toBe(
      ' fill=none stroke = red'
    );
    const start = performance.now();
    expect(symbolOf(`<svg data-a=${'a'.repeat(200_000)} fill="none">x</svg>`)).toBe(' fill="none"');
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('reads a value as a value, whatever it contains', () => {
    expect(symbolOf(`<svg data-a="1 > 0 fill='red'" fill="none">x</svg>`)).toBe(' fill="none"');
  });

  it('leaves out what is no <svg>, and says so', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      expect(symbolOf('<svg onload="alert(1)>x</svg>')).toBeUndefined();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('from-outside'));
    } finally {
      warn.mockRestore();
    }
  });
});

describe('A reference to the sprite', () => {
  // Browsers decode the fragment before they look for the id: "a%20b" would look for "a b". Encoding
  // more than the sign itself breaks other names: Firefox does not find "é" as "%C3%A9".
  it.each([
    ['a%20b', 'a%2520b'],
    ['100%', '100%25'],
    ['café', 'café'],
  ])('finds the icon %s', (name, fragment) => {
    expect(renderIconRef(name)).toContain(`href="#cyber-icon-${fragment}"`);
  });
});

describe('An icon with a reserved name', () => {
  it('is registered like any other, and leaves the registry itself alone', () => {
    const before = Object.getPrototypeOf(icons) as object;
    const svg = '<svg viewBox="0 0 24 24"></svg>';
    registerIcon({ name: '__proto__', svg, category: 'tech', description: '', tags: [] });
    try {
      expect(Object.getPrototypeOf(icons)).toBe(before);
      expect(iconExists('svg')).toBe(false);
      expect(getIcon('__proto__')).toBe(svg);
      expect(getRegisteredIcons()).toContain('__proto__');
    } finally {
      Reflect.deleteProperty(icons, '__proto__');
      Object.setPrototypeOf(icons, before);
    }
  });
});

describe('Data URI', () => {
  it('stays whole inside an unquoted url()', () => {
    expect(getIconDataUri('chip', 'rgb(255, 0, 0)')).not.toMatch(/[()'"\s]/);
  });

  it('should generate valid data URI', () => {
    const uri = getIconDataUri('chip');
    expect(uri).toMatch(/^data:image\/svg\+xml,/);
    expect(uri).toContain('%3Csvg'); // encoded <svg
  });

  it('should replace color in data URI', () => {
    const uri = getIconDataUri('chip', '#ff0000');
    expect(uri).toContain('%23ff0000'); // encoded #ff0000
    expect(uri).not.toContain('currentColor');
  });

  it('should return null for nonexistent icon', () => {
    expect(getIconDataUri('nonexistent-icon-xyz')).toBeNull();
  });
});

describe('Icon List (Specs)', () => {
  it('should have icon count', () => {
    const count = getIconCount();
    expect(count).toBeGreaterThan(100); // We defined ~150 icons
  });

  it('should get all icon names', () => {
    const names = getAllIconNames();
    expect(Array.isArray(names)).toBe(true);
    expect(names.length).toBe(getIconCount());
  });

  it('should have unique icon names', () => {
    const names = getAllIconNames();
    const unique = new Set(names);
    expect(unique.size).toBe(names.length);
  });

  it('should have valid icon specs', () => {
    Object.values(ICON_LIST).forEach((specs) => {
      specs.forEach((spec) => {
        expect(spec.name).toBeDefined();
        expect(spec.name.length).toBeGreaterThan(0);
        expect(spec.description).toBeDefined();
        expect(Array.isArray(spec.tags)).toBe(true);
        expect(spec.tags.length).toBeGreaterThan(0);
      });
    });
  });
});

describe('Icon Coverage', () => {
  it('lists exactly the icons that are registered', () => {
    expect(getAllIconNames().sort()).toEqual(getRegisteredIcons().sort());
  });

  it('exports every one of them by name: double-check is DoubleCheckIcon', () => {
    const exportOf = (name: string) =>
      name.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase()) + 'Icon';
    expect({ ...individual }).toEqual(
      Object.fromEntries(getAllIconNames().map((name) => [exportOf(name), icons[name]?.svg]))
    );
  });
});
