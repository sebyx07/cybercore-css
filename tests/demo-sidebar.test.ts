// The sidebar of the documentation pages, rendered as the browser would for an address.
import { createElement } from 'react';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import DocsShell from '../demo/src/components/DocsShell';

vi.mock('virtual:cybercore-shell', () => ({
  default: {
    version: '0.0.0',
    themes: [],
    routes: [],
    modules: [{ group: 'components', slug: 'buttons', name: 'Buttons' }],
  },
}));

/** The links the sidebar marks as the page the reader is on. */
function current(address: string): string[] {
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [address] }, createElement(DocsShell))
  );
  return [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>([^<]*)/g)].map(
    ([, text = '']) => text
  );
}

describe('documentation sidebar', () => {
  // GitHub Pages serves each page as a directory, so a visit starts with a slash at the end; a
  // link followed on the site leaves it out.
  it.each([
    ['/docs', 'Getting started'],
    ['/docs/theming', 'Theming and tokens'],
    ['/components', 'Components'],
    ['/components/buttons', 'Buttons'],
    ['/icons', 'Icons'],
  ])('marks the page at %s, with and without a slash at the end', (path, name) => {
    expect(current(path)).toEqual([name]);
    expect(current(`${path}/`)).toEqual([name]);
  });
});
