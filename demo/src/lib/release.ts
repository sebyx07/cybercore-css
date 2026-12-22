/**
 * The site shows the framework as it is in the repository. The snippets load what npm serves, which
 * is older until 1.0 is released. What needs 1.0 says so, until data/cdn.json names it.
 */
export function pendingNote(published: string): string | undefined {
  const major = Number(published.split('.')[0]);
  return major >= 1 ? undefined : 'Needs version 1.0, which is not on npm yet.';
}
