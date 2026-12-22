/** Scrolls to an element with the focus. One that takes none does so until it loses it. */
export function landOn(element: HTMLElement): void {
  element.scrollIntoView();
  element.focus({ preventScroll: true });
  if (document.activeElement === element) return;
  element.tabIndex = -1;
  element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true });
  element.focus({ preventScroll: true });
}

/** The element a URL hash names, or null: also for a hash that is not valid percent-encoding. */
export function hashTarget(hash: string): HTMLElement | null {
  try {
    return hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
  } catch {
    return null;
  }
}
