// Promises the demo site makes: templates that need nothing but the default bundle, a search that
// finds things by class name, links that exist, and a preview frame that cannot reach the page.
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  buildEntries,
  buildRoutes,
  DOCS_BUNDLE,
  searchIndex,
  THEME_PREVIEW,
} from '../demo/src/data/build';
import { heroData } from '../demo/src/data/site-data';
import { TEMPLATE_LIST } from '../demo/src/data/template-list';
import { TEMPLATES, templateSource } from '../demo/src/data/templates';
import { WHATS_NEW } from '../demo/src/data/whats-new';
import { highlight } from '../demo/src/lib/highlight';
import {
  FRAME_SANDBOX,
  parseFrameMessage,
  previewDocument,
} from '../demo/src/lib/preview-document';
import { search } from '../demo/src/lib/search';
import { classesIn } from '../demo/src/lib/snippet-classes';
import { FONTS_SNIPPET } from '../demo/src/site';
import { docsData } from '../demo/vite/docs-data';
import { meta } from './demo-meta';
import { readManifest } from './sass';

const { docs } = DOCS_BUNDLE;
const entries = [
  ...buildEntries('components', docs.components, meta.modules),
  ...buildEntries('effects', docs.effects, meta.modules),
  ...buildEntries('utilities', docs.utilities, meta.modules),
];
const routes = buildRoutes(entries);
const paths = new Set(routes.map((route) => route.path));
const pathOf = (to: string) => to.replace(/[?#].*$/, '');

const bundle = new Set(meta.bundleClasses);
const classesOf = (html: string) =>
  [...html.matchAll(/class="([^"]*)"/g)].flatMap((match) => (match[1] ?? '').split(/\s+/));
const valuesOf = (html: string, attribute: string) =>
  [...html.matchAll(new RegExp(`\\s${attribute}="([^"]*)"`, 'g'))].map((match) => match[1] ?? '');

describe('range inputs without a script', () => {
  // Nothing moves a filled part there: at 0% there is none, which is right wherever the thumb is.
  // Without the property the framework fills half of the track.
  it.each([
    ...TEMPLATE_LIST.map(({ slug }) => [slug, templateSource(slug)] as const),
    ['theme preview', THEME_PREVIEW] as const,
  ])('fill no part of the track that would stay behind the thumb: %s', (_, html) => {
    for (const [range] of html.matchAll(/<input[^>]*type="range"[^>]*>/g)) {
      expect(range).toContain('style="--range-value: 0%"');
    }
  });
});

describe('templates', () => {
  it('has a route for every one', () => {
    for (const { slug } of TEMPLATE_LIST) expect(paths).toContain(`/templates/${slug}`);
  });

  describe.each(TEMPLATE_LIST)('$slug', ({ slug }) => {
    const html = templateSource(slug);

    it('is framework-only: no script, no stylesheet of its own, no class outside the bundle', () => {
      expect(html).not.toMatch(/<script|<style|\son\w+=/i);
      const foreign = classesOf(html).filter(
        // `cell-status` is the table component's own API.
        (name) => !bundle.has(name) && !name.startsWith('cell-')
      );
      expect(foreign).toEqual([]);
    });

    it('is a complete page with one h1, one main and the fonts the guide documents', () => {
      expect(html).toMatch(/^<!doctype html>\n<html lang="en"/);
      expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(html.match(/<main[\s>]/g)).toHaveLength(1);
      for (const line of FONTS_SNIPPET.split('\n')) expect(html).toContain(line);
    });

    it('points every id reference at an element', () => {
      const ids = valuesOf(html, 'id');
      expect(new Set(ids).size, 'duplicate id').toBe(ids.length);
      const references = [
        ...['for', 'popovertarget', 'commandfor', 'aria-labelledby', 'aria-describedby'].flatMap(
          (attribute) => valuesOf(html, attribute).flatMap((value) => value.split(/\s+/))
        ),
        ...valuesOf(html, 'href').flatMap((href) => (/^#./.test(href) ? [href.slice(1)] : [])),
      ];
      expect(references.filter((id) => !ids.includes(id))).toEqual([]);
    });

    it('sends the content of its file inputs, not only their names', () => {
      const forms = html.match(/<form[^]*?<\/form>/g) ?? [];
      const uploads = forms.filter((form) => form.includes('type="file"'));
      expect(html.match(/type="file"/g) ?? []).toHaveLength(uploads.length);
      for (const form of uploads)
        expect(form).toMatch(/^<form[^>]* enctype="multipart\/form-data"/);
    });

    it('says at every form that its action is still to be set', () => {
      const forms = html.match(/<form[^>]* action="#"/g) ?? [];
      const said = html.match(/<!-- Set action to [^>]+ -->\s*<form[^>]* action="#"/g) ?? [];
      expect(said).toHaveLength(forms.length);
    });
  });

  it('hands out the CDN build, not the local path', () => {
    for (const { html } of TEMPLATES) {
      expect(html).toContain('https://cdn.jsdelivr.net/npm/cybercore-css@');
      expect(html).not.toContain('dist/cybercore.css"');
    }
  });
});

describe('home page hero', () => {
  it('counts only modules that the one <link> tag loads', () => {
    const { counts } = heroData(entries, meta);
    const bundled = (group: string) =>
      meta.modules.filter((module) => module.group === group && module.inBundle).length;
    expect(counts.components).toBe(bundled('components'));
    expect(counts.effects).toBe(bundled('effects'));
    expect(counts.effects).toBeLessThan(meta.modules.filter((m) => m.group === 'effects').length);
  });
});

describe('home page news', () => {
  it('links to pages that exist and previews only the default bundle', () => {
    for (const item of WHATS_NEW) {
      for (const link of item.links) {
        expect(paths, link.to).toContain(pathOf(link.to));
        const [path, example] = link.to.split('#');
        const page = entries.find(({ group, slug }) => `/${group}/${slug}` === path);
        if (example)
          expect(
            page?.doc?.examples.map(({ id }) => id),
            link.to
          ).toContain(example);
      }
      const html = 'html' in item.preview ? item.preview.html : '';
      expect(classesOf(html).filter((name) => !bundle.has(name))).toEqual([]);
    }
  });
});

describe('search', () => {
  const items = searchIndex(entries, meta);
  const first = (query: string) => search(items, query)[0]?.hits[0];

  it('only leads to pages that exist', () => {
    expect(items.filter((item) => !paths.has(pathOf(item.to))).map((item) => item.to)).toEqual([]);
  });

  it.each([
    ['buttons', '/components/buttons'],
    ['.cyber-btn--filled', '/components/buttons'],
    ['glitch', '/effects/glitch'],
    ['--color-accent', '/docs/theming#token-color-accent'],
    ['shield-check', '/icons?q=shield-check'],
    ['install', '/docs#install'],
    ['sign in', '/templates/sign-in'],
    ['select', '/components/inputs'],
    ['dialog', '/components/modal'],
    ['date picker', '/components/calendar'],
    ['llms.txt', '/docs#agents'],
  ])('puts the right hit first for "%s"', (query, to) => {
    expect(first(query)?.to).toBe(to);
  });

  // Cards mention `.cyber-tooltip`, a toolbar mentions `.cyber-dropdown`: neither defines it.
  const named = entries.filter(({ slug, module }) => module?.classes.includes(`cyber-${slug}`));
  it.each(named.map(({ slug }) => slug))('puts the module that defines .cyber-%s first', (slug) => {
    const hit = search(items, `.cyber-${slug}`)
      .flatMap((group) => group.hits)
      .find(({ to }) => /^\/(components|effects|utilities)\//.test(to));
    expect(hit?.to).toMatch(new RegExp(`/${slug}$`));
  });

  it('says which class matched', () => {
    expect(first('.cyber-btn--filled')?.via).toBe('cyber-btn--filled');
  });

  it('needs every word to match', () => {
    expect(search(items, 'button zzzz')).toEqual([]);
  });

  it('says how many results it leaves out', () => {
    const [tokens] = search(items, '--c');
    const all = items.filter((item) => item.kind === 'token' && item.title.startsWith('--c'));
    expect(tokens?.kind).toBe('token');
    expect(tokens?.hits.length).toBeLessThan(all.length);
    expect(tokens?.total).toBeGreaterThanOrEqual(all.length);
  });

  it('shows pages before anything is typed', () => {
    expect(search(items, '  ')[0]?.kind).toBe('page');
  });
});

describe('preview frame', () => {
  it('runs in an opaque origin with the network closed', () => {
    expect(FRAME_SANDBOX).not.toContain('allow-same-origin');
    const html = previewDocument('/a.css', 'https://fonts.example/css?a&b', 'https://site.example');
    const policy = /Content-Security-Policy" content="([^"]*)"/.exec(html)?.[1] ?? '';
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("form-action 'none'");
    expect(policy).toMatch(/img-src https:\/\/site\.example data:(;|$)/);
    expect(html).toContain('href="https://site.example/a.css"');
  });

  it('believes nothing the frame says that is not one of its messages', () => {
    expect(parseFrameMessage({ type: 'error', message: 'x' })).toEqual({
      type: 'error',
      message: 'x',
    });
    expect(parseFrameMessage({ type: 'size', height: 120 })).toEqual({ type: 'size', height: 120 });
    expect(parseFrameMessage({ type: 'shown', id: 3 })).toEqual({ type: 'shown', id: 3 });
    for (const junk of [
      null,
      'ready',
      {},
      { type: 'size', height: '9' },
      { type: 'size', height: NaN },
      { type: 'shown' },
      { type: 'eval' },
    ]) {
      expect(parseFrameMessage(junk)).toBeNull();
    }
  });
});

describe('examples', () => {
  const pages = Object.values(docs).flatMap((group) => Object.values(group));
  const targetsOf = (html: string) =>
    valuesOf(html, 'href').filter((href) => href.startsWith('#') && !href.includes('$'));

  it('link to an element of the example, or to the example itself', () => {
    const dead = pages.flatMap(({ slug, examples = [] }) =>
      examples.flatMap(({ id, html }) => {
        const known = new Set([id, ...valuesOf(html, 'id')]);
        return targetsOf(html)
          .filter((href) => !known.has(href.slice(1)))
          .map((href) => `${slug}#${id}: ${href}`);
      })
    );
    expect(dead).toEqual([]);
  });

  it('never put what is typed into a form in the address: each says how it is sent', () => {
    const open = pages.flatMap(({ slug, examples = [] }) =>
      examples
        .filter(({ html }) => /<form(?![^>]*\smethod="(post|dialog)")/.test(html))
        .map(({ id }) => `${slug}#${id}`)
    );
    expect(open).toEqual([]);
  });

  it('say what is current on the element that takes the focus, not on a label around it', () => {
    const silent = pages.flatMap(({ slug, thumbnail = '', examples = [] }) =>
      [thumbnail, ...examples.map(({ html }) => html)].filter((html) =>
        /<label[^>]*\saria-current/.test(html)
      ).length > 0
        ? [slug]
        : []
    );
    expect(silent).toEqual([]);
  });

  it('link to elements that exist in the theme preview', () => {
    const ids = valuesOf(THEME_PREVIEW, 'id').map((id) => `#${id}`);
    expect(ids).toEqual(expect.arrayContaining(targetsOf(THEME_PREVIEW)));
  });

  // One group leaves a gap, and the loop jumps where the copy should have been.
  it('fill every marquee track with a group and its hidden copy', () => {
    const marquees = pages.flatMap(({ thumbnail, examples = [] }) =>
      [thumbnail ?? '', ...examples.map(({ html }) => html)].flatMap(
        (html) => html.match(/<[^>]+cyber-marquee__track[^]*$/) ?? []
      )
    );
    expect(marquees.length).toBeGreaterThan(1);
    for (const html of marquees) {
      expect(html).toMatch(/cyber-marquee__group[^]*cyber-marquee__group"? aria-hidden="true"/);
    }
  });
});

describe('highlighting', () => {
  it('takes a tag with more attributes than a call takes arguments', () => {
    const source = `<a ${'b="c" '.repeat(200_000)}>`;
    const tokens = highlight(source, 'markup');
    expect(tokens.length).toBeGreaterThan(200_000);
    expect(tokens.map(({ text }) => text).join('')).toBe(source);
  });
});

describe('class names in a snippet', () => {
  it('are found in either kind of quotes, and only in class attributes', () => {
    const html = `<p class="cyber-a other"><b class='cyber-b'></b><i data-class="cyber-c"></i>`;
    expect(classesIn(html)).toEqual(['cyber-a', 'cyber-b']);
  });
});

describe('module pages', () => {
  const moduleOf = (id: string) => meta.modules.find((module) => module.id === id);

  // Transitions shares `.cyber-transition` with Animation, which the bundle has.
  it('say which modules the default stylesheet leaves out, by the manifest', () => {
    const left = meta.modules.filter((module) => !module.inBundle).map(({ id }) => id);
    expect(left.sort()).toEqual(readManifest().sassOnly.sort());
  });

  it('say where a property is set, or that it may come from an ancestor', () => {
    const selectorOf = (id: string, name: string) =>
      moduleOf(id)?.customProperties.find((property) => property.name === name)?.selector;
    expect(selectorOf('components/buttons', '--btn-color')).toBe('.cyber-btn');
    expect(selectorOf('effects/marquee', '--marquee-duration')).toBeNull();
    // Only the keyframes of the beam move it.
    expect(selectorOf('effects/beam', '--beam-angle')).toBeUndefined();
    // The meter changes this theme token in forced colours.
    expect(selectorOf('components/meter', '--color-danger')).toBeUndefined();
  });
});

describe('dev server', () => {
  // The theme builder and the token tables hold a copy of the token values, a module page one of
  // its classes and properties: swapping the stylesheet is not enough.
  it.each([
    'core/_variables.scss',
    'themes/_accents.scss',
    'components/_buttons.scss',
    'effects/_glitch.scss',
  ])('reloads the page after an edit of %s', (file) => {
    const sent: unknown[] = [];
    const server = {
      moduleGraph: { getModuleById: () => undefined },
      ws: { send: (message: unknown) => sent.push(message) },
    };
    const root = resolve(import.meta.dirname, '..');
    const plugin = docsData(resolve(root, 'demo'), root).find(
      ({ name }) => name === 'cybercore-docs-data'
    );
    const update = plugin?.handleHotUpdate as (context: object) => void;
    update({ file: resolve(root, 'src/scss', file), server });
    expect(sent).toEqual([{ type: 'full-reload' }]);
  });

  it('watches the templates, which lie outside its root', () => {
    const watched: string[] = [];
    const server = { watcher: { add: (path: string) => watched.push(path) } };
    const root = resolve(import.meta.dirname, '..');
    const plugin = docsData(resolve(root, 'demo'), root).find(
      ({ name }) => name === 'cybercore-docs-data'
    );
    (plugin?.configureServer as (server: object) => void)(server);
    expect(watched).toContain(resolve(root, 'examples/templates'));
  });
});
