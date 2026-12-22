import { Link } from 'react-router';
import templates from 'virtual:cybercore-templates';

import CopyButton from '../components/CopyButton';
import TemplateFrame from '../components/TemplateFrame';
import { PENDING } from '../site';

function Templates() {
  return (
    <article className="site-wrap site-wide">
      <header className="site-wide__header">
        <h1 className="site-page__title">Templates</h1>
        <p className="site-page__lead">
          {templates.length} complete pages. Each is one HTML file with two links, the framework and
          its web fonts: no script tag, no extra CSS, no build. Copy one, change the words, ship it.
        </p>
      </header>

      <ul className="site-templates">
        {templates.map((template) => (
          <li key={template.slug} className="site-template">
            <Link
              to={`/templates/${template.slug}`}
              className="site-template__shot"
              tabIndex={-1}
              aria-hidden="true"
            >
              <TemplateFrame
                slug={template.slug}
                title=""
                width={1280}
                height={800}
                decorative
                defer
              />
            </Link>
            <div className="site-template__body">
              <h2 className="site-template__title">
                <Link to={`/templates/${template.slug}`}>{template.name}</Link>
              </h2>
              <p className="site-template__text">{template.summary}</p>
              <div className="site-template__actions">
                <Link
                  className="cyber-btn cyber-btn--sm cyber-btn--filled"
                  to={`/templates/${template.slug}`}
                  aria-label={`Open ${template.name}`}
                >
                  Open
                </Link>
                <CopyButton
                  text={template.html}
                  label={`Copy HTML of ${template.name}`}
                  pending={PENDING}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default Templates;
