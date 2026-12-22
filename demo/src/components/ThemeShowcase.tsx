import { THEMES_SINCE_1_0 } from '../data/unreleased';
import { titleCase } from '../lib/format';
import { DEFAULT_THEME, THEMES, useTheme } from '../lib/theme';
import { PENDING } from '../site';

import CodeBlock from './CodeBlock';

function themeSnippet(theme: string): string {
  if (theme === DEFAULT_THEME) {
    return `<!-- The default theme needs no attribute -->
<html lang="en">`;
  }
  return `<html lang="en" data-theme="${theme}">`;
}

const OVERRIDE_SNIPPET = `/* Your stylesheet, loaded after Cybercore */
:root {
  --color-accent: #7df9ff;
  --font-display: "Orbitron", system-ui, sans-serif;
}`;

/** Theme picker with live swatches of the named tokens. Falls back to token overrides when one theme ships. */
function ThemeShowcase({ swatches }: { swatches: string[] }) {
  const [theme, setTheme] = useTheme();
  const hasThemes = THEMES.length > 1;

  return (
    <div className="site-themes">
      <div>
        {hasThemes && (
          <div className="site-themes__picker" role="group" aria-label="Theme">
            {THEMES.map((name) => (
              <button
                key={name}
                type="button"
                className={name === theme ? 'cyber-btn cyber-btn--filled' : 'cyber-btn'}
                aria-pressed={name === theme}
                onClick={() => setTheme(name)}
              >
                {titleCase(name)}
              </button>
            ))}
          </div>
        )}
        <ul className="site-swatches">
          {swatches.map((name) => (
            <li key={name} className="site-swatch">
              <span className="site-swatch__chip" style={{ background: `var(${name})` }} />
              <code>{name}</code>
            </li>
          ))}
        </ul>
      </div>
      {hasThemes ? (
        <CodeBlock
          code={themeSnippet(theme)}
          language="html"
          title="HTML"
          pending={THEMES_SINCE_1_0.has(theme) ? PENDING : undefined}
        />
      ) : (
        <CodeBlock code={OVERRIDE_SNIPPET} language="css" title="CSS" />
      )}
    </div>
  );
}

export default ThemeShowcase;
