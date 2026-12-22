import docsBundle from 'virtual:cybercore-docs';

import { buildEntries } from '../data/entries';

import { meta } from './meta';

import type { ModuleEntry, ModuleGroup } from '../data/types';

/** Full docs of every module. Large: import it from documentation pages only. */
export const ENTRIES: Record<ModuleGroup, ModuleEntry[]> = {
  components: buildEntries('components', docsBundle.docs.components, meta.modules),
  effects: buildEntries('effects', docsBundle.docs.effects, meta.modules),
  utilities: buildEntries('utilities', docsBundle.docs.utilities, meta.modules),
};

export function findEntry(group: ModuleGroup, slug: string | undefined): ModuleEntry | undefined {
  return ENTRIES[group].find((entry) => entry.slug === slug);
}
