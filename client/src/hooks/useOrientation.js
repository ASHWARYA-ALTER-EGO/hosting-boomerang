import { useSyncExternalStore } from 'react';

/**
 * Reports 'vertical' below 768px, matching the Tailwind md breakpoint.
 *
 * useSyncExternalStore is the right tool here: the media query is an external
 * source of truth that React subscribes to, so there is no effect, no extra
 * render, and no chance of reading a stale width on the first paint.
 */
export function useOrientation(breakpoint = 768) {
  const query = `(max-width: ${breakpoint - 1}px)`;

  const isNarrow = useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    // Server rendering has no window, so assume the desktop layout.
    () => false
  );

  return isNarrow ? 'vertical' : 'horizontal';
}
