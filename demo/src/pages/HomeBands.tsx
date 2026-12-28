import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Link } from 'react-router';
import hero from 'virtual:cybercore-hero';
import home from 'virtual:cybercore-home';

import CodeBlock from '../components/CodeBlock';
import InstallTabs from '../components/InstallTabs';
import ModuleGallery from '../components/ModuleGallery';
import TemplateFrame from '../components/TemplateFrame';
import ThemeShowcase from '../components/ThemeShowcase';
import { TEMPLATE_LIST } from '../data/template-list';
import { WHATS_NEW } from '../data/whats-new';
import { formatBytes } from '../lib/format';
import { hashTarget, landOn } from '../lib/hash';
import { CHANGELOG_URL, CHARTS_URL, FONTS_SNIPPET, OWNER_URL } from '../site';

const { counts } = hero;

const FACTS: { term: string; value: string }[] = [
  { term: 'JavaScript shipped', value: '0 bytes' },
  { term: 'Stylesheet, gzipped', value: formatBytes(home.gzipBytes) },
  { term: 'Runtime dependencies', value: '0' },
  { term: 'Design tokens', value: String(counts.tokens) },
  { term: 'Cascade layers', value: home.layers.join(' › ') },
];

const FIRST_MARKUP = `<section class="cyber-hud" aria-labelledby="relay">
  <h2 class="cyber-hud__label" id="relay">Relay 04</h2>
  <p class="cyber-mb-md">Uplink stable. 126 of 128 nodes answer.</p>
  <button class="cyber-btn cyber-btn--filled" type="button">Deploy</button>
  <button class="cyber-btn" type="button">Run a trace</button>
</section>`;

// The crew channel is already on the page, in the news.
const FEATURED_TEMPLATES = TEMPLATE_LIST.filter(({ slug }) => slug !== 'comms').slice(0, 3);

function Install() {
  return (
    <section className="site-band" aria-labelledby="install-title">
      <div className="site-wrap">
        <h2 id="install-title" className="site-band__title">
          Two tags and you are in
        </h2>
        <ol className="site-steps">
          <li className="site-steps__item">
            <h3 className="site-steps__title">Link the stylesheet</h3>
            <InstallTabs />
          </li>
          <li className="site-steps__item">
            <h3 className="site-steps__title">Add the fonts</h3>
            <CodeBlock code={FONTS_SNIPPET} language="html" title="Fonts" />
          </li>
          <li className="site-steps__item site-steps__item--wide">
            <h3 className="site-steps__title">Write HTML</h3>
            <div className="site-steps__pair">
              <CodeBlock code={FIRST_MARKUP} language="html" title="HTML" />
              <div
                className="site-example__preview site-steps__result"
                // Markup comes from this file, never from users.
                dangerouslySetInnerHTML={{ __html: FIRST_MARKUP }}
              />
            </div>
          </li>
        </ol>
        <p className="site-band__foot">
          <Link to="/docs" className="site-more">
            Read the full setup guide
          </Link>
        </p>
      </div>
    </section>
  );
}

function News() {
  return (
    <section className="site-band" aria-labelledby="new-title">
      <div className="site-wrap">
        <div className="site-band__head">
          <h2 id="new-title" className="site-band__title">
            New in 1.1
          </h2>
          <p className="site-band__lead">
            Nothing you use was renamed or removed: class names and tokens stay put until 2.0.
          </p>
        </div>
        <ul className="site-news">
          {WHATS_NEW.map((item) => (
            <li key={item.title} className="site-news__item">
              {'template' in item.preview ? (
                <div className="site-news__preview site-news__preview--page">
                  <TemplateFrame
                    slug={item.preview.template}
                    title=""
                    width={1280}
                    height={800}
                    decorative
                    defer
                  />
                </div>
              ) : (
                <div
                  className="site-news__preview"
                  // A picture of the components: not focusable, not announced.
                  inert
                  aria-hidden="true"
                  // Markup comes from the docs data files in this repo, never from users.
                  dangerouslySetInnerHTML={{ __html: item.preview.html }}
                />
              )}
              <h3 className="site-news__title">{item.title}</h3>
              <p className="site-news__text">{item.text}</p>
              <ul className="site-news__links">
                {item.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <p className="site-band__foot">
          <a href={CHANGELOG_URL} className="site-more">
            Read the whole changelog
          </a>
        </p>
      </div>
    </section>
  );
}

function Gallery() {
  return (
    <section className="site-band" aria-labelledby="gallery-title">
      <div className="site-wrap">
        <div className="site-band__head">
          <h2 id="gallery-title" className="site-band__title">
            Components, running live
          </h2>
          <p className="site-band__lead">
            Nothing below is a screenshot. Each tile renders the same markup its page lets you copy.
          </p>
        </div>
        <ModuleGallery tiles={home.gallery} as="h3" />
        <p className="site-band__foot">
          <Link to="/components" className="site-more">
            See all {counts.components} components
          </Link>
        </p>
      </div>
    </section>
  );
}

function Templates() {
  return (
    <section className="site-band" aria-labelledby="templates-title">
      <div className="site-wrap">
        <div className="site-band__head">
          <h2 id="templates-title" className="site-band__title">
            Start from a finished page
          </h2>
          <p className="site-band__lead">
            {counts.templates} templates in plain HTML, without a script tag or a line of extra CSS.
          </p>
        </div>
        <ul className="site-shots">
          {FEATURED_TEMPLATES.map((template) => (
            <li key={template.slug} className="site-tile">
              <TemplateFrame
                slug={template.slug}
                title=""
                width={1280}
                height={800}
                decorative
                defer
              />
              <div className="site-tile__body">
                <h3 className="site-tile__title">
                  <Link to={`/templates/${template.slug}`} className="site-tile__link">
                    {template.name}
                  </Link>
                </h3>
              </div>
            </li>
          ))}
        </ul>
        <p className="site-band__foot">
          <Link to="/templates" className="site-more">
            See all {counts.templates} templates
          </Link>
        </p>
      </div>
    </section>
  );
}

function Themes() {
  return (
    <section className="site-band" aria-labelledby="themes-title">
      <div className="site-wrap">
        <div className="site-band__head">
          <h2 id="themes-title" className="site-band__title">
            One attribute changes the city
          </h2>
          <p className="site-band__lead">
            Themes are sets of custom properties. Pick one and this whole site follows, because it
            reads the same tokens you will. Or tune your own and check its contrast as you go.
          </p>
        </div>
        <ThemeShowcase swatches={home.swatches} />
        <p className="site-band__foot">
          <Link to="/theme-builder" className="cyber-btn cyber-btn--filled">
            Open the theme builder
          </Link>
        </p>
      </div>
    </section>
  );
}

function Facts() {
  return (
    <section className="site-band" aria-labelledby="facts-title">
      <div className="site-wrap site-split">
        <div>
          <h2 id="facts-title" className="site-band__title">
            Small, layered, honest about motion
          </h2>
          <p className="site-band__lead">
            Styles live in cascade layers, so your own CSS wins without specificity fights. Animated
            effects stop when the visitor asks for reduced motion.
          </p>
        </div>
        <dl className="site-specs">
          {FACTS.map((fact) => (
            <div key={fact.term} className="site-specs__row">
              <dt>{fact.term}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Companions() {
  return (
    <section className="site-band" aria-labelledby="more-title">
      <div className="site-wrap">
        <h2 id="more-title" className="site-band__title">
          Icons and charts in the same skin
        </h2>
        <div className="site-duo">
          <div className="site-duo__item">
            <div
              className="site-duo__icons cyber-text-cyan"
              aria-hidden="true"
              // Icon SVGs come from the framework's own registry.
              dangerouslySetInnerHTML={{ __html: home.iconSample }}
            />
            <h3 className="site-duo__title">{counts.icons} SVG icons</h3>
            <p>
              Outline, solid, duotone and glitch variants. Import one icon or the whole set, with
              types.
            </p>
            <Link to="/icons" className="site-more">
              Search the icons
            </Link>
          </div>
          <div className="site-duo__item">
            <div
              className="site-duo__icons cyber-text-magenta"
              aria-hidden="true"
              // Icon SVGs come from the framework's own registry.
              dangerouslySetInnerHTML={{ __html: home.chartSample }}
            />
            <h3 className="site-duo__title">cybercore-charts</h3>
            <p>
              A zero-dependency SVG chart library in the same neon palette, for the dashboards these
              components end up in.
            </p>
            <a href={CHARTS_URL} className="site-more">
              Open cybercore-charts
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Close() {
  return (
    <section className="site-band site-close" aria-labelledby="close-title">
      <div className="site-wrap">
        <h2 id="close-title" className="site-close__title">
          Start with one link tag
        </h2>
        <div className="cyber-flex cyber-flex-wrap cyber-gap-sm cyber-justify-center">
          <Link to="/docs" className="cyber-btn cyber-btn--filled cyber-btn--lg">
            Get started
          </Link>
          <Link to="/templates" className="cyber-btn cyber-btn--lg">
            Pick a template
          </Link>
        </div>
        <p className="cyber-mt-md">
          <a href={OWNER_URL} className="site-more">
            More open source on sebyx07.com
          </a>
        </p>
      </div>
    </section>
  );
}

const BANDS = [
  { id: 'install', Band: Install },
  { id: 'news', Band: News },
  { id: 'gallery', Band: Gallery },
  { id: 'templates', Band: Templates },
  { id: 'themes', Band: Themes },
  { id: 'facts', Band: Facts },
  { id: 'companions', Band: Companions },
  { id: 'close', Band: Close },
];

/**
 * The home page below its first screen. The bands mount one per task, top to
 * bottom: together they are the longest block of work on the page, and nobody
 * can see them yet.
 */
function HomeBands() {
  const [mounted, setMounted] = useState(1);

  useEffect(() => {
    if (mounted === BANDS.length) return;
    const timer = window.setTimeout(() => setMounted(mounted + 1), 0);
    return () => window.clearTimeout(timer);
  }, [mounted]);

  // A link to a band, such as /#install-title, was followed before the band was here.
  const arrivedRef = useRef(false);
  useLayoutEffect(() => {
    if (arrivedRef.current) return;
    const target = hashTarget(window.location.hash);
    if (!target) return;
    arrivedRef.current = true;
    landOn(target);
  }, [mounted]);

  return BANDS.slice(0, mounted).map(({ id, Band }) => <Band key={id} />);
}

export default HomeBands;
