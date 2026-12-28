import { useLayoutEffect, useRef, useState } from 'react';

import { Link, useLocation } from 'react-router';

import { GROUP_LABEL } from '../data/entries';
import { shell } from '../lib/shell';
import { normalizePath } from '../routes';
import { CHANGELOG_URL, CHARTS_URL } from '../site';

import RoutedPage from './RoutedPage';

import type { ModuleGroup } from '../data/types';

const GROUPS: ModuleGroup[] = ['components', 'effects', 'utilities'];

interface SideLinkProps {
  to: string;
  children: string;
}

/** Not a NavLink: with `end` that one misses the slash the address of a served page ends in. */
function SideLink({ to, children }: SideLinkProps) {
  const current = normalizePath(useLocation().pathname) === to;
  return (
    <Link
      to={to}
      className={current ? 'site-side__link site-side__link--active' : 'site-side__link'}
      aria-current={current ? 'page' : undefined}
    >
      {children}
    </Link>
  );
}

/** Sidebar plus content column shared by every documentation page. */
function DocsShell() {
  const { pathname } = useLocation();
  // Open only for the page it was opened on, so following a link closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const sideRef = useRef<HTMLElement>(null);

  // The list is longer than the screen and scrolls on its own: start it where the reader is.
  // By hand, because scrollIntoView() moves the page as well.
  useLayoutEffect(() => {
    const side = sideRef.current;
    const link = side?.querySelector('[aria-current]');
    if (!side || !link) return;
    const box = side.getBoundingClientRect();
    const { top, bottom } = link.getBoundingClientRect();
    if (top < box.top || bottom > box.bottom) {
      side.scrollTop += top - box.top - side.clientHeight / 2;
    }
  }, [pathname]);

  return (
    <div className="site-wrap site-docs">
      <aside ref={sideRef} className="site-side">
        <button
          type="button"
          className="cyber-btn cyber-btn--sm site-side__toggle"
          aria-expanded={open}
          aria-controls="docs-nav"
          onClick={() => setOpenOn(open ? null : pathname)}
        >
          Browse docs
        </button>
        <nav id="docs-nav" className="site-side__nav" aria-label="Documentation" data-open={open}>
          <p className="site-side__heading">Start</p>
          <ul className="site-side__list">
            <li>
              <SideLink to="/docs">Getting started</SideLink>
            </li>
            <li>
              <SideLink to="/docs/theming">Theming and tokens</SideLink>
            </li>
            <li>
              <SideLink to="/theme-builder">Theme builder</SideLink>
            </li>
            <li>
              <SideLink to="/templates">Templates</SideLink>
            </li>
          </ul>

          {GROUPS.map((group) => (
            <div key={group}>
              <p className="site-side__heading">
                <SideLink to={`/${group}`}>{GROUP_LABEL[group]}</SideLink>
              </p>
              <ul className="site-side__list">
                {shell.modules
                  .filter((entry) => entry.group === group)
                  .map((entry) => (
                    <li key={entry.slug}>
                      <SideLink to={`/${group}/${entry.slug}`}>{entry.name}</SideLink>
                    </li>
                  ))}
              </ul>
            </div>
          ))}

          <p className="site-side__heading">More</p>
          <ul className="site-side__list">
            <li>
              <SideLink to="/icons">Icons</SideLink>
            </li>
            <li>
              <a className="site-side__link" href={CHANGELOG_URL}>
                Changelog
              </a>
            </li>
            <li>
              <a className="site-side__link" href={CHARTS_URL}>
                Used with cybercore-charts
              </a>
            </li>
          </ul>
        </nav>
      </aside>

      <div className="site-docs__content">
        <RoutedPage />
      </div>
    </div>
  );
}

export default DocsShell;
