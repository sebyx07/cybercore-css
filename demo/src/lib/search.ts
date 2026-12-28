import type { SearchItem, SearchKind } from './site-types';

export interface SearchHit extends SearchItem {
  /** The keyword that matched, when the title did not: usually a class name. */
  via?: string;
}

export interface SearchGroup {
  kind: SearchKind;
  hits: SearchHit[];
  /** How many matched. More than `hits` when the list was cut. */
  total: number;
}

export const KIND_LABEL: Record<SearchKind, string> = {
  page: 'Pages',
  component: 'Components',
  effect: 'Effects',
  utility: 'Utilities',
  template: 'Templates',
  token: 'Tokens',
  icon: 'Icons',
};

// Shown before anything is typed, and the tie-break between equal matches.
const KIND_ORDER = Object.keys(KIND_LABEL) as SearchKind[];
const PER_GROUP = 6;
/** For a query that only one kind answers, such as `--cyber-cyan-`. */
const ONE_GROUP = 50;

interface TermMatch {
  score: number;
  via?: string;
}

/** How well one lower-case term matches an item. Zero means not at all. */
function matchTerm(item: SearchItem, term: string): TermMatch {
  const title = item.title.toLowerCase();
  if (title === term) return { score: 100 };
  if (title.startsWith(term)) return { score: 80 };

  const words = item.keywords.split(' ');
  // "select" is `.cyber-select` before it is a part of `--color-selection-bg`
  const block = words.find((word) => word === `cyber-${term}`);
  if (block) return { score: 70, via: block };
  if (title.split(/[\s-]+/).some((word) => word.startsWith(term))) return { score: 60 };

  const exact = words.find((word) => word === term);
  if (exact) return { score: 55, via: exact };
  if (title.includes(term)) return { score: 45 };
  const prefix = words.find((word) => word.startsWith(term));
  if (prefix) return { score: 35, via: prefix };
  const partial = words.find((word) => word.includes(term));
  if (partial) return { score: 25, via: partial };
  return { score: item.hint.toLowerCase().includes(term) ? 10 : 0 };
}

/**
 * Ranks items against a query. Every word has to match something; groups come
 * in the order of their best hit, so the likeliest result is always first.
 */
export function search(items: SearchItem[], query: string): SearchGroup[] {
  // `.cyber-btn` is how people write a class; the index holds bare names.
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.replace(/^\.+/, ''))
    .filter(Boolean);

  if (terms.length === 0) {
    return KIND_ORDER.slice(0, 2).map((kind) => {
      const hits = items.filter((item) => item.kind === kind).slice(0, PER_GROUP);
      // A selection, not a cut: nothing was asked yet.
      return { kind, hits, total: hits.length };
    });
  }

  const groups = new Map<SearchKind, { hit: SearchHit; score: number }[]>();
  for (const item of items) {
    const matches = terms.map((term) => matchTerm(item, term));
    if (matches.some((match) => match.score === 0)) continue;
    const score = matches.reduce((sum, match) => sum + match.score, 0) / terms.length;
    const via = matches.find((match) => match.via)?.via;
    const group = groups.get(item.kind) ?? [];
    group.push({ hit: via ? { ...item, via } : item, score });
    groups.set(item.kind, group);
  }

  const limit = groups.size === 1 ? ONE_GROUP : PER_GROUP;
  return [...groups]
    .map(([kind, scored]) => {
      // Array.prototype.sort is stable: equal scores keep the order of the docs.
      const ranked = scored.sort((a, b) => b.score - a.score).slice(0, limit);
      return {
        kind,
        best: ranked[0]?.score ?? 0,
        hits: ranked.map(({ hit }) => hit),
        total: scored.length,
      };
    })
    .sort((a, b) => b.best - a.best || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
    .map(({ kind, hits, total }) => ({ kind, hits, total }));
}
