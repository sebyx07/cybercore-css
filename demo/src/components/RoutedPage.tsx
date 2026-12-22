import { Suspense, useLayoutEffect, useRef } from 'react';

import { NavigationType, Outlet, useLocation, useNavigationType } from 'react-router';

import { hashTarget } from '../lib/hash';

import PageFallback from './PageFallback';

import type { Location } from 'react-router';

/** Renders the matched page and runs its arrival once the page's code is there. */
function RoutedPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Outlet />
      <Arrival />
    </Suspense>
  );
}

/**
 * A new page starts at its top, or at the anchor the link named, with focus
 * moved into the content so keyboard and screen reader users land there too.
 * It lives inside the Suspense boundary: outside it, the effect would look for
 * the anchor while the page is still loading.
 */
function Arrival() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const previousRef = useRef<Location | null>(null);

  useLayoutEffect(() => {
    const from = previousRef.current;
    previousRef.current = location;
    const { pathname, hash, key } = location;
    // A page writes its state into the address (the icon filters, a theme) by replacing it. That
    // drops the hash too, and goes nowhere.
    const stays =
      pathname === from?.pathname && (navigationType === NavigationType.Replace || !from.hash);
    if (from?.key === key || (stays && !hash)) return;

    // The first page of a visit: the browser has put focus and scroll where they belong.
    const isEntry = key === 'default';
    if (!isEntry) {
      document.getElementById('main')?.focus({ preventScroll: true });
    }
    const target = hashTarget(hash);
    if (target) {
      target.scrollIntoView();
    } else if (!isEntry) {
      window.scrollTo(0, 0);
    }
  }, [location, navigationType]);

  return null;
}

export default RoutedPage;
