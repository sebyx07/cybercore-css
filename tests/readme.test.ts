// The README lists what is in the framework: a new module that is missing there is not found.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { TEMPLATE_LIST } from '../demo/src/data/template-list';
import { STATIC_ROUTES } from '../demo/src/routes';
import { SITE_URL } from '../demo/src/site';

import { readManifest } from './sass';

const ROOT = resolve(import.meta.dirname, '..');
const README = readFileSync(join(ROOT, 'README.md'), 'utf8');
const { modules, sassOnly } = readManifest();
const linked = (text: string) =>
  [...text.matchAll(new RegExp(`${SITE_URL}(/[^)\\s#]*?)/?[)#]`, 'g'))].map(
    ([, path = '']) => path
  );

/** The README line that starts with this bold label. */
const line = (label: string) =>
  README.split('\n').find((text) => text.startsWith(`- **${label}:**`)) ?? '';

describe('README.md', () => {
  it('links every component', () => {
    const components = modules.filter((id) => id.startsWith('components/'));
    const links = new Set(linked(README));
    expect(components.filter((id) => !links.has(`/${id}`))).toEqual([]);
  });

  it('lists each effect where it is: in the default stylesheet or on demand', () => {
    const effects = modules.filter((id) => id.startsWith('effects/')).map((id) => `/${id}`);
    const onDemand = effects.filter((path) => sassOnly.includes(path.slice(1)));
    expect(linked(line('Loaded on demand')).sort()).toEqual([...onDemand].sort());
    expect(linked(line('In the default stylesheet')).sort()).toEqual(
      effects.filter((path) => !onDemand.includes(path)).sort()
    );
  });

  it('links to pages of the site that exist', () => {
    const pages = new Set([
      ...STATIC_ROUTES.map(({ path }) => path),
      ...TEMPLATE_LIST.map(({ slug }) => `/templates/${slug}`),
      ...modules.map((id) => `/${id}`),
      ...['', '/components', '/effects', '/utilities', '/llms-full.txt', '/llms.txt'],
    ]);
    expect(linked(README).filter((path) => !pages.has(path))).toEqual([]);
  });
});
