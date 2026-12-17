import { useSyncExternalStore, useCallback } from 'react';

/** Minimal hash routing, hand written rather than taken from a library. */
function subscribe(onChange) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const read = () => window.location.hash.replace(/^#\/?/, '') || 'how';

export function useHashRoute() {
  const route = useSyncExternalStore(subscribe, read, () => 'how');

  const navigate = useCallback((next) => {
    window.location.hash = `/${next}`;
    // Jumping to a new page should start at the top, as a page load would.
    window.scrollTo({ top: 0 });
  }, []);

  return [route, navigate];
}
