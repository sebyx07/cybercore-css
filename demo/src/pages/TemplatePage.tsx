import { useState } from 'react';

import { Link, useParams } from 'react-router';
import templates from 'virtual:cybercore-templates';

import CodeBlock from '../components/CodeBlock';
import CopyButton from '../components/CopyButton';
import RichText from '../components/RichText';
import TemplateFrame, { standaloneUrl } from '../components/TemplateFrame';
import { PENDING, REPO_URL } from '../site';

import NotFound from './NotFound';

const SCREENS = [
  { id: 'desktop', label: 'Desktop', width: 1440, height: 900 },
  { id: 'tablet', label: 'Tablet', width: 820, height: 1000 },
  { id: 'phone', label: 'Phone', width: 390, height: 780 },
] as const;

function TemplatePage() {
  const { slug } = useParams<{ slug: string }>();
  const [screenId, setScreenId] = useState<(typeof SCREENS)[number]['id']>('desktop');
  const position = templates.findIndex((candidate) => candidate.slug === slug);
  const template = templates[position];
  if (!template) {
    return <NotFound />;
  }

  const screen = SCREENS.find((candidate) => candidate.id === screenId) ?? SCREENS[0];
  const next = templates[(position + 1) % templates.length];

  return (
    <article className="site-wrap site-wide">
      <header className="site-wide__header">
        <p className="site-page__crumb">
          <Link to="/templates">Templates</Link>
        </p>
        <h1 className="site-page__title">{template.name}</h1>
        <p className="site-page__lead">{template.summary}</p>
        <div className="site-template__actions">
          <CopyButton
            text={template.html}
            label={`Copy HTML of ${template.name}`}
            idle="Copy HTML"
            className="cyber-btn--filled"
            pending={PENDING}
          />
          <a className="cyber-btn cyber-btn--sm" href={standaloneUrl(template.slug)}>
            Open full page
          </a>
          <a
            className="cyber-btn cyber-btn--sm cyber-btn--ghost"
            href={`${REPO_URL}/blob/main/examples/templates/${template.slug}.html`}
          >
            Source file
          </a>
        </div>
      </header>

      <section className="site-section" aria-label="Preview">
        <div
          className="cyber-segmented site-template__screens"
          role="radiogroup"
          aria-label="Screen"
        >
          {SCREENS.map((option) => (
            <label key={option.id} className="cyber-segmented__option">
              <input
                type="radio"
                name="screen"
                value={option.id}
                checked={option.id === screenId}
                onChange={() => setScreenId(option.id)}
              />{' '}
              {option.label}
            </label>
          ))}
        </div>
        <div className="site-template__stage" style={{ maxWidth: `${screen.width}px` }}>
          <TemplateFrame
            slug={template.slug}
            title={`${template.name} at ${screen.width} pixels wide`}
            width={screen.width}
            height={screen.height}
          />
        </div>
      </section>

      <div className="site-template__facts">
        <section aria-labelledby="notes-title">
          <h2 className="site-section__title" id="notes-title">
            Worth knowing
          </h2>
          <ul className="site-list">
            {template.notes.map((note) => (
              <li key={note}>
                <RichText text={note} />
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="uses-title">
          <h2 className="site-section__title" id="uses-title">
            Built with
          </h2>
          <ul className="site-classes">
            {template.uses.map((module) => (
              <li key={module.slug}>
                <Link className="cyber-chip site-template__use" to={`/components/${module.slug}`}>
                  {module.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="site-section" aria-labelledby="code-title">
        <h2 className="site-section__title" id="code-title">
          The whole file
        </h2>
        <CodeBlock
          code={template.html}
          language="html"
          title={`${template.slug}.html`}
          pending={PENDING}
        />
      </section>

      {next && (
        <nav className="site-pager" aria-label="More templates">
          <span />
          <Link className="site-pager__link site-pager__link--next" to={`/templates/${next.slug}`}>
            <span className="site-pager__hint">Next</span>
            {next.name}
          </Link>
        </nav>
      )}
    </article>
  );
}

export default TemplatePage;
