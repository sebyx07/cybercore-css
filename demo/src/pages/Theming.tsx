import { Link } from 'react-router';
import home from 'virtual:cybercore-home';

import CodeBlock from '../components/CodeBlock';
import ScrollTable from '../components/ScrollTable';
import ThemeShowcase from '../components/ThemeShowcase';
import { TOKEN_SECTIONS, tokenAnchor, tokenSection } from '../data/token-sections';
import { titleCase } from '../lib/format';
import { meta } from '../lib/meta';
import { THEMES } from '../lib/theme';

import type { TokenSection } from '../data/token-sections';
import type { TokenMeta } from '../lib/meta-types';
import type { CSSProperties, ReactNode } from 'react';

function groupTokens(tokens: TokenMeta[]): Map<TokenSection, TokenMeta[]> {
  const groups = new Map<TokenSection, TokenMeta[]>(TOKEN_SECTIONS.map((section) => [section, []]));
  for (const token of tokens) {
    groups.get(tokenSection(token.name))?.push(token);
  }
  return groups;
}

/** A live sample that reads the token itself, so it follows the active theme. */
function preview(sectionId: string, name: string): ReactNode {
  const value = `var(${name})`;
  const box = (style: CSSProperties) => <span className="site-token__box" style={style} />;

  switch (sectionId) {
    case 'palette':
    case 'semantic':
      return box({ background: value });
    case 'glow':
      return name.includes('text') ? (
        <span className="site-token__sample" style={{ textShadow: value }}>
          Aa
        </span>
      ) : (
        box({ boxShadow: value, background: 'var(--color-bg-elevated)' })
      );
    case 'type':
      if (name.startsWith('--font-')) {
        return (
          <span className="site-token__sample" style={{ fontFamily: value }}>
            Deck 0123
          </span>
        );
      }
      if (name.startsWith('--text-')) {
        return (
          <span className="site-token__sample site-token__sample--clip" style={{ fontSize: value }}>
            Aa
          </span>
        );
      }
      if (name.startsWith('--tracking-')) {
        return (
          <span className="site-token__sample" style={{ letterSpacing: value }}>
            DECK
          </span>
        );
      }
      return null;
    case 'spacing':
      return <span className="site-token__bar" style={{ width: value }} />;
    case 'shape':
      return name.startsWith('--radius-')
        ? box({ borderRadius: value, background: 'var(--color-bg-elevated)' })
        : name.includes('width') || /-(thin|medium|thick)$/.test(name)
          ? box({ borderTop: `${value} solid var(--color-text-primary)`, borderRadius: 0 })
          : null;
    default:
      return null;
  }
}

const OVERRIDE = `/* Loaded after Cybercore. Unlayered, so it wins over the theme layer. */
:root {
  --color-accent: #7df9ff;
  --color-accent-light: #c4fcff; /* focus rings, hovered links */
  --color-accent-dark: #2b8a91;
  --color-bg-primary: #05070d;
  --font-display: "Orbitron", system-ui, sans-serif;
}`;

const CUSTOM_THEME = `[data-theme="toxic"] {
  --color-accent: #7cff4f;
  --color-accent-light: #b9ffa1;
  --color-accent-dark: #3f8a26;
  --color-bg-primary: #0b0f05;
}`;

const SCOPED = `<!-- Tokens are inherited, so a token set on one element restyles its subtree -->
<button class="cyber-btn" style="--color-accent: #7cff4f">Toxic</button>`;

function Theming() {
  const groups = groupTokens(meta.tokens);
  const themeNames = meta.themes.map((theme) => theme.name);

  return (
    <article className="site-page">
      <header className="site-page__header">
        <h1 className="site-page__title">Theming and tokens</h1>
        <p className="site-page__lead">
          Every colour, size and curve in Cybercore is a CSS custom property. Change a token and
          each component that reads it follows. No Sass variables, no rebuild.
        </p>
      </header>

      <section className="site-section" id="themes" aria-labelledby="themes-title">
        <h2 className="site-section__title" id="themes-title">
          Themes
        </h2>
        {THEMES.length > 1 ? (
          <p>
            This build ships {themeNames.length} themes. Set <code>data-theme</code> on the{' '}
            <code>&lt;html&gt;</code> element to switch. Leave it off for the default, cyan. The
            picker below changes this site, because the site reads the same tokens.
          </p>
        ) : (
          <p>
            This build ships one theme. The swatches below are its accents and surfaces, read live
            from the stylesheet. Add your own theme with a <code>data-theme</code> block, as shown
            further down.
          </p>
        )}
        <ThemeShowcase swatches={home.swatches} />
      </section>

      <section className="site-section" id="override" aria-labelledby="override-title">
        <h2 className="site-section__title" id="override-title">
          Override tokens
        </h2>
        <p>
          Tokens are declared on <code>:root</code> inside the <code>theme</code> cascade layer.
          Redeclare them in your own stylesheet to restyle everything at once, or let the{' '}
          <Link to="/theme-builder">theme builder</Link> write the block for you.
        </p>
        <CodeBlock code={OVERRIDE} language="css" title="Global override" />
        <p>Group overrides under an attribute to make a theme of your own:</p>
        <CodeBlock code={CUSTOM_THEME} language="css" title="Custom theme" />
        <p>Or set a token on a single element:</p>
        <div
          className="site-example__preview"
          // Markup comes from this file, never from users.
          dangerouslySetInnerHTML={{ __html: SCOPED.split('\n').slice(1).join('\n') }}
        />
        <CodeBlock code={SCOPED} language="html" title="Scoped override" />
      </section>

      <section className="site-section" id="tokens" aria-labelledby="tokens-title">
        <h2 className="site-section__title" id="tokens-title">
          Token reference
        </h2>
        <p>
          All {meta.tokens.length} tokens, read from the compiled stylesheet when this site was
          built. Previews render the live value, so they change with the theme.
        </p>

        {[...groups.entries()]
          .filter(([, tokens]) => tokens.length > 0)
          .map(([section, tokens]) => (
            <section
              key={section.id}
              id={`tokens-${section.id}`}
              className="site-tokens"
              aria-labelledby={`tokens-${section.id}-title`}
            >
              <h3 className="site-tokens__title" id={`tokens-${section.id}-title`}>
                {section.title}
              </h3>
              <p>{section.text}</p>
              <ScrollTable label={`${section.title} tokens`}>
                <thead>
                  <tr>
                    <th scope="col">Token</th>
                    <th scope="col">Preview</th>
                    <th scope="col">Default value</th>
                    {themeNames.length > 0 && <th scope="col">Changes in</th>}
                  </tr>
                </thead>
                <tbody>
                  {tokens.map((token) => (
                    <tr key={token.name} id={tokenAnchor(token.name)} className="site-token-row">
                      <th scope="row" className="site-table__key">
                        <code>{token.name}</code>
                      </th>
                      <td className="site-token">{preview(section.id, token.name)}</td>
                      <td className="site-table__value">{token.value || 'Set by themes only'}</td>
                      {themeNames.length > 0 && (
                        <td className="site-table__value">
                          {themeNames
                            .filter((name) => name in token.themes)
                            .map(titleCase)
                            .join(', ')}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </ScrollTable>
            </section>
          ))}
      </section>
    </article>
  );
}

export default Theming;
