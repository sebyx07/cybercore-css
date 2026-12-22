// VS Code custom data, version 1.1: completion and hover for the tokens in CSS and for the
// theming attributes in HTML. Formats:
// https://github.com/microsoft/vscode-css-languageservice/blob/main/docs/customData.md
// https://github.com/microsoft/vscode-html-languageservice/blob/main/docs/customData.md
import postcss from 'postcss';

import type { DesignToken } from './tokens.ts';

const REFERENCES = [{ name: 'Cybercore CSS', url: 'https://sebyx07.github.io/cybercore-css/' }];

// One line per attribute the theme layer matches; tests/artifacts.test.ts fails on a missing one.
export const ATTRIBUTES: Record<string, string> = {
  'data-theme': 'Accent of this element and everything in it.',
  'data-contrast': 'Forces high contrast here, whatever the system preference.',
  'data-motion': 'Forces reduced motion here, whatever the system preference.',
  'data-glow': 'Scopes the glows to this element, so `--glow-intensity` can be set on it.',
};

const markdown = (value: string) => ({ kind: 'markdown', value });
const serialize = (data: object) => `${JSON.stringify(data, null, 2)}\n`;

export function buildCssData(tokens: DesignToken[]): string {
  const properties = tokens.map(({ name, css, description, resolved }) => {
    const value = css === resolved ? `\`${css}\`` : `\`${css}\`\n\nResolves to \`${resolved}\``;
    return { name, description: markdown(`${description}\n\n${value}`), references: REFERENCES };
  });
  return serialize({ version: 1.1, properties });
}

/** The `data-*` attributes the theme layer reads, each with the values it has rules for. */
export function themingAttributes(css: string): Map<string, string[]> {
  const attributes = new Map<string, Set<string>>();
  postcss.parse(css).walkAtRules('layer', (layer) => {
    if (layer.params !== 'theme') {
      return;
    }
    layer.walkRules((rule) => {
      for (const match of rule.selector.matchAll(/\[(data-[\w-]+)(?:="?([\w-]+)"?)?\]/g)) {
        const [, name = '', value] = match;
        const values = attributes.get(name) ?? new Set();
        attributes.set(name, value === undefined ? values : values.add(value));
      }
    });
  });
  return new Map([...attributes].map(([name, values]) => [name, [...values]]));
}

export function buildHtmlData(css: string): string {
  const globalAttributes = [...themingAttributes(css)].map(([name, values]) => ({
    name,
    description: markdown(ATTRIBUTES[name] ?? 'Cybercore theming attribute.'),
    // "v" is the value set VS Code reserves for attributes that take no value.
    ...(values.length > 0
      ? { values: values.map((value) => ({ name: value })) }
      : { valueSet: 'v' }),
    references: REFERENCES,
  }));
  return serialize({ version: 1.1, globalAttributes });
}
