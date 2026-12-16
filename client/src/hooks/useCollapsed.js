import { useState, useCallback, useEffect } from 'react';

const KEY = 'boomerang.rail.collapsed';

/**
 * Whether the navigation rail is collapsed, remembered between visits.
 *
 * A reviewer who collapses the rail to read a wide table should not find it
 * expanded again on the next page, so the choice is stored. localStorage can
 * throw in a private window, so every access is guarded rather than assumed.
 */
export function useCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, collapsed ? '1' : '0');
    } catch {
      /* storage unavailable; the choice simply does not persist */
    }
  }, [collapsed]);

  return [collapsed, useCallback(() => setCollapsed((value) => !value), [])];
}
