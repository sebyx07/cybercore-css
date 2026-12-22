import { lazy, Suspense, useEffect, useState } from 'react';

const loadPalette = () => import('./CommandPalette');
const CommandPalette = lazy(loadPalette);

const IS_APPLE = /mac|iphone|ipad/i.test(navigator.userAgent);

/** The search field in the header. It and Ctrl+K (Cmd+K) open the palette. */
function SearchButton() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return;
      if (event.altKey || event.shiftKey) return;
      event.preventDefault();
      setOpen(true);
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
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
        // The palette's code and index arrive before the click does.
        onPointerEnter={() => void loadPalette()}
        onFocus={() => void loadPalette()}
      >
        <svg className="site-search__icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M11 11l3.5 3.5M12.5 7A5.5 5.5 0 1 1 1.5 7a5.5 5.5 0 0 1 11 0z" />
        </svg>
        <span className="site-search__label">Search</span>
        <kbd className="site-search__keys" aria-hidden="true">
          {IS_APPLE ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>
      {open && (
        <Suspense fallback={null}>
          <CommandPalette onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

export default SearchButton;
