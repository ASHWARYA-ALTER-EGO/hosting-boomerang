import { useCallback, useEffect, useState } from 'react';

import { createHook, getHook, patchHook } from '../api/relay.js';

const KEY = 'boomerang.endpoint';

// Private windows and locked-down browsers can refuse storage, and the page
// should still work for the length of the visit.
function remembered() {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
function remember(token) {
  try {
    window.localStorage.setItem(KEY, token);
  } catch {
    /* nothing to do: the endpoint simply is not remembered */
  }
}

/**
 * The visitor's own endpoint.
 *
 * There is no login. The first visit creates an endpoint and keeps its token
 * in this browser; coming back finds it again. If the server has since deleted
 * it (idle for a day) a fresh one is made, so the page never dead-ends.
 */
export function useHook() {
  const [state, setState] = useState({ status: 'loading', hook: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const saved = remembered();
        if (saved) {
          try {
            const { hook } = await getHook(saved);
            if (!cancelled) setState({ status: 'ready', hook, error: null });
            return;
          } catch (error) {
            if (error.code !== 'HOOK_NOT_FOUND') throw error;
          }
        }

        const { hook } = await createHook();
        remember(hook.token);
        if (!cancelled) setState({ status: 'ready', hook, error: null });
      } catch (error) {
        if (!cancelled) setState({ status: 'error', hook: null, error: error.message });
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  /** Changes the destination or how the built-in catcher behaves. */
  const update = useCallback(
    async (patch) => {
      const { hook } = await patchHook(state.hook.token, patch);
      setState({ status: 'ready', hook, error: null });
      return hook;
    },
    [state.hook],
  );

  /** Abandons this endpoint and starts with a new one. */
  const startOver = useCallback(async () => {
    const { hook } = await createHook();
    remember(hook.token);
    setState({ status: 'ready', hook, error: null });
  }, []);

  const retry = useCallback(() => {
    setState({ status: 'loading', hook: null, error: null });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, update, startOver, retry };
}
