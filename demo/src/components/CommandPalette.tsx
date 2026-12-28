import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { Link, useNavigate } from 'react-router';
import items from 'virtual:cybercore-search';

import { KIND_LABEL, search } from '../lib/search';

import type { KeyboardEvent } from 'react';

const PAGE = 5;

interface CommandPaletteProps {
  /** Runs after the dialog has closed and handed focus back. */
  onClose: () => void;
}

/**
 * Search over the whole site, on the framework's own `.cyber-command`. Focus
 * stays in the input; `aria-activedescendant` follows the arrow keys. Mount it
 * to open it: it closes itself and then calls `onClose`.
 */
function CommandPalette({ onClose }: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const id = useId();

  const groups = useMemo(() => search(items, query), [query]);
  const hits = groups.flatMap((group) => group.hits);
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const close = () => dialogRef.current?.close();

  const move = (index: number) => {
    if (hits.length === 0) return;
    const next = (index + hits.length) % hits.length;
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter and the arrows belong to the input method while it composes. In Safari `isComposing`
    // is already false on the Enter that takes the word: 229 is the only sign.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    const moves: Record<string, number> = {
      ArrowDown: active + 1,
      ArrowUp: active - 1,
      PageDown: Math.min(active + PAGE, hits.length - 1),
      PageUp: Math.max(active - PAGE, 0),
    };
    const target = moves[event.key];
    if (target !== undefined) {
      event.preventDefault();
      move(target);
      return;
    }
    const hit = hits[active];
    if (event.key === 'Enter' && hit) {
      event.preventDefault();
      // The key is still down from the search button.
      if (event.repeat) return;
      close();
      void navigate(hit.to);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="cyber-dialog cyber-command"
      aria-label="Search the site"
      closedby="any"
      onClose={onClose}
    >
      <div className="cyber-command__search">
        <input
          className="cyber-command__input"
          type="text"
          role="combobox"
          aria-label="Search components, tokens, icons and docs"
          aria-autocomplete="list"
          aria-expanded={hits.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={hits.length > 0 ? optionId(active) : undefined}
          placeholder="Button, --color-accent, shield"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            listRef.current?.scrollTo(0, 0);
          }}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          className="cyber-modal__close"
          aria-label="Close search"
          onClick={close}
        />
      </div>

      <div
        ref={listRef}
        className="cyber-command__list"
        role="listbox"
        id={`${id}-list`}
        aria-label="Results"
      >
        {groups.map((group) => (
          <div
            key={group.kind}
            className="cyber-command__group"
            role="group"
            aria-labelledby={`${id}-${group.kind}`}
          >
            <div className="cyber-command__heading" id={`${id}-${group.kind}`} role="presentation">
              {KIND_LABEL[group.kind]}
            </div>
            {group.hits.map((hit) => {
              const position = hits.indexOf(hit);
              return (
                <Link
                  key={hit.to + hit.title}
                  id={optionId(position)}
                  className="cyber-command__item site-palette__item"
                  role="option"
                  aria-selected={position === active}
                  tabIndex={-1}
                  to={hit.to}
                  onClick={close}
                  onPointerMove={() => setActive(position)}
                >
                  <span className="site-palette__title">{hit.title}</span>
                  <span className="cyber-command__hint site-palette__hint">
                    {hit.via?.startsWith('cyber-') ? `.${hit.via}` : hit.hint}
                  </span>
                </Link>
              );
            })}
          </div>
        ))}
      </div>
      <p className="cyber-command__empty">
        Nothing matches "{query}". Try a class name, a token or an icon tag.
      </p>
      {total > hits.length && (
        <p className="site-palette__more">
          {hits.length} of {total} results. Type more to narrow them down.
        </p>
      )}

      <div className="cyber-command__footer" aria-hidden="true">
        <span>
          <kbd>↑</kbd> <kbd>↓</kbd> move
        </span>
        <span>
          <kbd>Enter</kbd> open
        </span>
        <span>
          <kbd>Esc</kbd> close
        </span>
      </div>
      <p className="cyber-sr-only" role="status">
        {hits.length === 0 ? 'No results' : `${total} ${total === 1 ? 'result' : 'results'}`}
      </p>
    </dialog>
  );
}

export default CommandPalette;
