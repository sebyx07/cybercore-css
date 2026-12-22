// Takes selectors apart, for tests that resolve the cascade of compiled CSS themselves.
import type postcss from 'postcss';

const SIMPLE =
  /::?[\w-]+(?:\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?|\.[\w-]+|\[[^\]]+\]|[a-z][\w-]*|\*/g;

/** The compounds of a selector, each as its simple selectors; the last one is the subject. */
export function compounds(selector: string): string[][] {
  const parts: string[] = [''];
  let depth = 0;
  for (const char of selector) {
    if ('(['.includes(char)) depth++;
    if (')]'.includes(char)) depth--;
    if (depth === 0 && ' >+~'.includes(char)) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts.filter(Boolean).map((part) => part.match(SIMPLE) ?? []);
}

/** Classes, attributes and pseudo-classes (1000 each), then types and pseudo-elements (1 each). */
export function specificity(selector: string): number {
  return compounds(selector)
    .flat()
    .reduce((sum, simple) => {
      if (simple === '*' || simple.startsWith(':where(')) return sum;
      if (/^(::|[a-z])/.test(simple)) return sum + 1;
      const list = /^:(?:is|not|has)\((.*)\)$/.exec(simple)?.[1];
      if (!list) return sum + 1000;
      return sum + Math.max(...list.split(/,\s*(?![^(]*\))/).map(specificity));
    }, 0);
}

/** `.block__part--variant` is always used together with `.block__part`. */
export const withBase = (simple: string[]) =>
  simple.flatMap((name) =>
    /^\.[\w-]+?--/.test(name) ? [name, name.replace(/--.*$/, '')] : [name]
  );

/** Conditional at-rules around a node, without `@layer`. */
export function conditions(node: postcss.Node): string[] {
  const found: string[] = [];
  for (let parent = node.parent as postcss.Node | undefined; parent; parent = parent.parent) {
    if (parent.type !== 'atrule') continue;
    const { name, params } = parent as postcss.AtRule;
    if (name !== 'layer') found.push(`@${name} ${params}`);
  }
  return found;
}
