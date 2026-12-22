import { lazy, Suspense } from 'react';

import { Link } from 'react-router';
import hero from 'virtual:cybercore-hero';

import AccentPicker from '../components/AccentPicker';
import CodeBlock from '../components/CodeBlock';
import CopyButton from '../components/CopyButton';
import { cdnSnippet, NPM_INSTALL } from '../site';

const { counts, panel } = hero;

const HomeBands = lazy(() => import('./HomeBands'));

function Home() {
  return (
    <>
      <section className="site-hero" aria-labelledby="hero-title">
        <div className="site-wrap site-hero__grid">
          <div className="site-hero__copy">
            <h1 id="hero-title" className="site-hero__title">
              Cyberpunk interfaces in{' '}
              <span
                className="cyber-glitch cyber-inline-block site-hero__accent"
                data-text="pure CSS"
              >
                pure CSS
              </span>
            </h1>
            <p className="site-hero__lead">
              {counts.components} components and {counts.effects} effects behind one{' '}
              <code>&lt;link&gt;</code> tag, plus {counts.icons} SVG icons. No JavaScript, no build
              step, any framework.
            </p>
            <div className="site-hero__install">
              <div className="site-hero__row">
                <code className="site-hero__command site-hero__command--shell">{NPM_INSTALL}</code>
                <CopyButton text={NPM_INSTALL} label="Copy npm install command" />
              </div>
              <div className="site-hero__row">
                <code className="site-hero__command">{cdnSnippet('jsdelivr')}</code>
                <CopyButton text={cdnSnippet('jsdelivr')} label="Copy CDN link tag" />
              </div>
            </div>
            <div className="cyber-flex cyber-flex-wrap cyber-gap-sm">
              <Link to="/docs" className="cyber-btn cyber-btn--filled cyber-btn--lg">
                Get started
              </Link>
              <Link to="/components" className="cyber-btn cyber-btn--lg">
                Browse components
              </Link>
            </div>
          </div>

          <div className="site-hero__panel">
            {/* Markup comes from the docs data files in this repo, never from users. */}
            <div dangerouslySetInnerHTML={{ __html: panel }} />
            <div className="site-hero__tune">
              <span>Retune it</span>
              <AccentPicker />
            </div>
            <details className="site-hero__source">
              <summary>This panel is 100% Cybercore. See the markup</summary>
              <CodeBlock code={panel} language="html" title="Deck status panel" />
            </details>
          </div>
        </div>
      </section>

      {/* Holds the footer below the fold until the bands arrive. */}
      <Suspense fallback={<div className="site-home-rest" />}>
        <HomeBands />
      </Suspense>
    </>
  );
}

export default Home;
