import { useEffect, useState } from 'react';

import { INK, SLATE, RULE, OK, BAD } from '../../theme.js';

/**
 * A block of text with a copy button that reports what really happened.
 * The confirmation appears only after the clipboard write resolves, and says
 * so plainly if the browser refuses.
 */
export default function CopyBlock({ text, label, wrap = false }) {
  const [state, setState] = useState('idle');

  useEffect(() => {
    if (state === 'idle') return undefined;
    const timer = setTimeout(() => setState('idle'), 1600);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('done');
    } catch {
      setState('failed');
    }
  }

  return (
    <div className="flex items-start gap-2 rounded-[6px] border p-2.5" style={{ borderColor: RULE, background: '#f4f7f5' }}>
      <pre
        className={`mono m-0 min-w-0 flex-1 text-[12.5px] leading-[1.5] ${wrap ? 'whitespace-pre-wrap break-all' : 'overflow-x-auto'}`}
        style={{ color: INK }}
      >
        {text}
      </pre>
      <button
        onClick={copy}
        aria-label={label}
        className="min-h-9 shrink-0 rounded-[5px] border px-3 text-[12.5px] font-semibold hover:bg-black/[0.04]"
        style={{ borderColor: RULE, color: state === 'done' ? OK : state === 'failed' ? BAD : SLATE }}
      >
        {state === 'done' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy'}
      </button>
    </div>
  );
}
