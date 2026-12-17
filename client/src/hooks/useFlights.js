import { useEffect, useRef, useState } from 'react';

import { detectFlights, snapshotAttempts } from '../map/relayLayout.js';

/**
 * Watches the polled events and reports which ones just made an attempt.
 *
 * The map plays an animation for each. Remembering the previous counts is
 * what lets one poll tell "nothing happened" from "this one tried again".
 */
export function useFlights(events) {
  const seen = useRef(null);
  const [flights, setFlights] = useState({});

  useEffect(() => {
    if (!events) return;

    // The first look only records. Events already there are not news.
    if (seen.current !== null) {
      const fresh = detectFlights(seen.current, events);
      if (fresh.length > 0) {
        setFlights((current) => ({ ...current, ...Object.fromEntries(fresh.map((f) => [f.eventId, f])) }));
      }
    }
    seen.current = snapshotAttempts(events);
  }, [events]);

  return flights;
}
