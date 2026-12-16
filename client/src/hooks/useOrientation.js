import { useEffect, useState } from 'react';

/**
 * Reports 'vertical' below 768px, matching the Tailwind md breakpoint.
 * Listens rather than reading once, so rotating a phone re-lays the map.
 */
export function useOrientation(breakpoint = 768) {
  const query = `(max-width: ${breakpoint - 1}px)`;
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = (event) => setIsNarrow(event.matches);
    media.addEventListener('change', update);
    setIsNarrow(media.matches);
    return () => media.removeEventListener('change', update);
  }, [query]);

  return isNarrow ? 'vertical' : 'horizontal';
}
