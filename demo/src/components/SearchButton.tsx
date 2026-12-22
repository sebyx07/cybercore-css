import { createElement, useEffect, useState } from 'react';

type Palette = typeof import('./CommandPalette').default;

let loading: Promise<Palette> | null = null;

/** The palette's code. A failed load is forgotten, so the next call asks the network again. */
function loadPalette(): Promise<Palette> {
  loading ??= import('./CommandPalette').then(
    (module) => module.default,
    (error: unknown) => {
      loading = null;
      throw error;
    }
  );
  return loading;
}

/** Ahead of the click, which tries again and reports it when this fails. */
function preloadPalette() {
  loadPalette().catch(() => undefined);
}

const IS_APPLE = /mac|iphone|ipad/i.test(navigator.userAgent);

/** The search field in the header. It and Ctrl+K (Cmd+K) open the palette. */
function SearchButton() {
  const [palette, setPalette] = useState<Palette | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  const show = () => {
    loadPalette().then(
      (loaded) => {
        setPalette(() => loaded);
        setFailed(false);
        setOpen(true);
      },
      () => setFailed(true)
    );
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return;
      if (event.altKey || event.shiftKey) return;
      event.preventDefault();
      show();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <button
        type="button"
        className="site-search"
        aria-haspopup="dialog"
        aria-label={failed ? 'Retry search' : undefined}
        aria-keyshortcuts="Control+K Meta+K"
        onClick={show}
        // The palette's code and index arrive before the click does.
        onPointerEnter={preloadPalette}
        onFocus={preloadPalette}
      >
        <svg className="site-search__icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M11 11l3.5 3.5M12.5 7A5.5 5.5 0 1 1 1.5 7a5.5 5.5 0 0 1 11 0z" />
        </svg>
        <span className="site-search__label">{failed ? 'Retry' : 'Search'}</span>
        <kbd className="site-search__keys" aria-hidden="true">
          {IS_APPLE ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>
      <span className="cyber-sr-only" role="status">
        {failed && 'Search did not load. Check the connection and try again.'}
      </span>
      {open && palette && createElement(palette, { onClose: () => setOpen(false) })}
    </>
  );
}

export default SearchButton;
