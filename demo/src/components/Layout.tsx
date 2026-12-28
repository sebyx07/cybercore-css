import { useEffect, useRef, useState } from 'react';

import { Link, NavLink, useLocation, useNavigate } from 'react-router';

import { shell } from '../lib/shell';
import { usePageMeta } from '../lib/usePageMeta';
import { CHANGELOG_URL, CHARTS_URL, MAINTAINER_URL, NPM_URL, OWNER_URL, REPO_URL } from '../site';

import RoutedPage from './RoutedPage';
import SearchButton from './SearchButton';
import ThemeSwitcher from './ThemeSwitcher';

const NAV = [
  { to: '/docs', label: 'Docs' },
  { to: '/components', label: 'Components' },
  { to: '/effects', label: 'Effects' },
  { to: '/templates', label: 'Templates' },
  { to: '/theme-builder', label: 'Theme builder' },
];

const FOOTER_NAV = [
  { to: '/docs', label: 'Getting started' },
  { to: '/docs/theming', label: 'Tokens' },
  { to: '/icons', label: 'Icons' },
  { to: '/utilities', label: 'Utilities' },
];

function Layout() {
  const { pathname, hash } = useLocation();
  // Open only for the page it was opened on, so following a link closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const navRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const navigate = useNavigate();

  usePageMeta();

  // Old hash routes (/#/docs) clicked while the site is already open.
  useEffect(() => {
    if (hash.startsWith('#/')) {
      void navigate(hash.slice(1), { replace: true });
    }
  }, [hash, navigate]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // An Esc in the search dialog, which opens over the menu, is for the dialog.
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      setMenuOpenOn(null);
      if (navRef.current?.contains(document.activeElement)) toggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpenOn(null);

  return (
    <div className="site">
      <a className="site-skip" href="#main">
        Skip to content
      </a>

      <header className="site-header">
        <nav
          ref={navRef}
          className={menuOpen ? 'cyber-nav cyber-nav--open' : 'cyber-nav'}
          aria-label="Main"
        >
          <Link to="/" className="cyber-nav__brand" onClick={closeMenu}>
            Cybercore
          </Link>

          <div className="site-header__tools">
            <SearchButton />
            <button
              ref={toggleRef}
              type="button"
              className="cyber-nav__toggle"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              aria-label="Menu"
              onClick={() => setMenuOpenOn(menuOpen ? null : pathname)}
            >
              <span className="cyber-nav__toggle-bar" />
              <span className="cyber-nav__toggle-bar" />
              <span className="cyber-nav__toggle-bar" />
            </button>
          </div>

          <div id="site-menu" className="cyber-nav__menu">
            <ul className="cyber-nav__links">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className="cyber-nav__link" onClick={closeMenu}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="cyber-nav__actions">
              <ThemeSwitcher />
              <a className="cyber-btn cyber-btn--sm site-header__repo" href={REPO_URL}>
                GitHub
              </a>
            </div>
          </div>
        </nav>
      </header>

      <main id="main" className="site-main" tabIndex={-1}>
        <RoutedPage />
      </main>

      <footer className="site-footer">
        <div className="site-wrap site-footer__inner">
          <div>
            <p className="site-footer__brand">Cybercore CSS</p>
            <p className="site-footer__line">
              AI-maintained by <a href={MAINTAINER_URL}>developerz.ai</a>. MIT licensed.
            </p>
            <p className="site-footer__line">v{shell.version}, the build this site runs on.</p>
          </div>
          <nav aria-label="Site and project">
            <ul className="site-footer__links">
              {FOOTER_NAV.map((item) => (
                <li key={item.to}>
                  <Link to={item.to}>{item.label}</Link>
                </li>
              ))}
            </ul>
            <ul className="site-footer__links">
              <li>
                <a href={REPO_URL}>GitHub</a>
              </li>
              <li>
                <a href={NPM_URL}>npm</a>
              </li>
              <li>
                <a href={CHANGELOG_URL}>Changelog</a>
              </li>
              <li>
                <a href={CHARTS_URL}>cybercore-charts</a>
              </li>
              <li>
                <a href={OWNER_URL}>sebyx07.com</a>
              </li>
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export default Layout;
