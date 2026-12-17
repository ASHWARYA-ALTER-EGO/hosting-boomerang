import { useEffect, useState } from 'react';

/** Text with a copy button that reports whether the copy really happened. */
export default function CopyBlock({ text, label }) {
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
    <div className="flex items-start gap-2 rounded-lg border p-2.5" style={{ borderColor: '#dfe6e3', background: '#f4f8f7' }}>
      <pre className="mono m-0 min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap break-all text-[12.5px] leading-[1.5]">{text}</pre>
      <button onClick={copy} aria-label={label} className="min-h-9 shrink-0 rounded-md border bg-white px-3 text-[12.5px] font-semibold" style={{ borderColor: '#dfe6e3', color: state === 'done' ? '#187a45' : state === 'failed' ? '#c62828' : '#56636c' }}>
        {state === 'done' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy'}
      </button>
    </div>
  );
}
