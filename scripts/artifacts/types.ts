// String-literal unions for TypeScript users: classes.d.ts and tokens.d.ts. Types only.
import type { Token } from './sources.ts';

const union = (names: string[]) =>
  names.length === 0 ? 'never' : `\n${names.map((name) => `  | '${name}'`).join('\n')}`;

/** `bundled` ships in cybercore.css; `all` also has the modules only the full bundle loads. */
export function buildClassTypes(bundled: string[], all: string[]): string {
  const inBundle = new Set(bundled);
  const extra = all.filter((name) => !inBundle.has(name));
  return `/** Classes of the default bundle, \`cybercore.css\`. */
export type CyberBundleClass = ${union(bundled)};

/** Classes outside the default bundle: load \`cybercore.full.min.css\` or their module. */
export type CyberExtraClass = ${union(extra)};

/** Every class the framework has. */
export type CyberClass = CyberBundleClass | CyberExtraClass;
`;
}

export function buildTokenTypes(tokens: Token[]): string {
  return `/** Every design token: the custom properties cybercore.css declares on \`:root\`. */
export type CyberToken = ${union(tokens.map(({ name }) => name))};
`;
}
