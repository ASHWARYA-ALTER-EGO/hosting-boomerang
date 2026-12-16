import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * Re-runs an async function on a timer and reports connection health.
 *
 * `stale` turns true as soon as a poll fails, so the UI can say
 * "Connection lost" instead of quietly showing numbers that have stopped
 * moving. Nothing here ever invents progress.
 */
export function usePolling(fetcher, intervalMs = 1000, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const savedFetcher = useRef(fetcher);

  // Written in an effect, not during render: a ref must not be touched while
  // rendering, and this only needs to be current by the time a poll fires.
  useEffect(() => {
    savedFetcher.current = fetcher;
  });

  const refresh = useCallback(async () => {
    try {
      const next = await savedFetcher.current();
      setData(next);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      if (cancelled) return;
      await refresh();
    }

    poll();
    const timer = setInterval(poll, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, refresh, ...deps]);

  return { data, error, loading, stale: Boolean(error), refresh };
}
