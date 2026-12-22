import { Suspense, useLayoutEffect } from 'react';

import { Outlet, useLocation } from 'react-router';

import PageFallback from './PageFallback';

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
  const { pathname, hash, key } = useLocation();
  // The first page of a visit: the browser has put focus and scroll where they belong.
  const isEntry = key === 'default';

  useLayoutEffect(() => {
    if (!isEntry) {
      document.getElementById('main')?.focus({ preventScroll: true });
    }
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (target) {
      target.scrollIntoView();
    } else if (!isEntry) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, isEntry]);

  return null;
}

export default RoutedPage;
