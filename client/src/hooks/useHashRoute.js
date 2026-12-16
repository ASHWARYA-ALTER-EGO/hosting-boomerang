import { useSyncExternalStore, useCallback } from 'react';

/**
 * Minimal hash routing, hand written rather than taken from a library.
 *
 * Two reasons. It needs no dependency for what amounts to reading one string,
 * and a hash route is never sent to the server, so refreshing or deep linking
 * works on any static host without rewrite rules. A path based router would
 * return 404 on refresh unless the host is configured for it.
 */
function subscribe(onChange) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const read = () => window.location.hash.replace(/^#\/?/, '') || 'explorer';

export function useHashRoute() {
  const route = useSyncExternalStore(subscribe, read, () => 'explorer');

  const navigate = useCallback((next) => {
    window.location.hash = `/${next}`;
    // Jumping to a new page should start at the top, as a page load would.
    window.scrollTo({ top: 0 });
  }, []);

  return [route, navigate];
}
