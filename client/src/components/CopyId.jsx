import { useState, useEffect } from 'react';
import { SLATE, OK } from '../theme.js';

/**
 * A monospace identifier that can be copied.
 *
 * The confirmation only appears after the clipboard write resolves, so it
 * reports what happened rather than what was attempted. If the browser denies
 * clipboard access the label says so instead of silently claiming success.
 */
export default function CopyId({ value, className = '' }) {
  const [state, setState] = useState('idle');

  useEffect(() => {
    if (state === 'idle') return undefined;
    const timer = setTimeout(() => setState('idle'), 1400);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState('done');
    } catch {
      setState('failed');
    }
  }

  return (
    <button
      onClick={copy}
      title={`Copy ${value}`}
      className={`mono group inline-flex items-center gap-1.5 rounded-[4px] px-1 py-0.5 hover:bg-black/[0.05] ${className}`}
    >
      {value}
      <span
        aria-hidden
        className="text-[11px] opacity-0 transition-opacity group-hover:opacity-100"
        style={{ color: state === 'done' ? OK : SLATE, opacity: state !== 'idle' ? 1 : undefined }}
      >
        {state === 'done' ? '✓' : state === 'failed' ? '✕' : '⧉'}
      </span>
      <span className="sr-only" aria-live="polite">
        {state === 'done' ? 'Copied' : state === 'failed' ? 'Copy failed' : ''}
      </span>
    </button>
  );
}
