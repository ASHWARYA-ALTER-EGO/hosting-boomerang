import { useSyncExternalStore } from 'react';

/** Reports 'vertical' below 768px, matching the Tailwind md breakpoint. */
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
