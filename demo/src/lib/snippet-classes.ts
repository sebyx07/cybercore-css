/** Every `cyber-*` class a snippet uses, in order of first appearance. */
export function classesIn(html: string): string[] {
  const found = new Set<string>();
  for (const [, double, single] of html.matchAll(/\sclass=(?:"([^"]*)"|'([^']*)')/g)) {
    for (const name of (double ?? single ?? '').split(/\s+/)) {
      if (name.startsWith('cyber-')) found.add(name);
    }
  }
  return [...found];
}
