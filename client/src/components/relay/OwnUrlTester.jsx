import { useEffect, useRef, useState } from 'react';

import { sendEvent, getEvent } from '../../api/relay.js';
import { classifyAttempt } from '../../map/relayLayout.js';
import { OUTCOMES } from './outcomes.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const FINISHED = ['delivered', 'failed', 'cancelled'];

/** Sends one test event to the visitor's own URL and reports, in plain words, how their server answered. */
export default function OwnUrlTester({ token, host, onSent }) {
  const [state, setState] = useState({ phase: 'idle' });
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function runTest() {
    const id = `test-${Math.random().toString(36).slice(2, 7)}`;
    setState({ phase: 'waiting', id });
    try {
      await sendEvent(token, { orderId: id, amountPaise: 50000 }, id);
      onSent(id);

      for (let i = 0; i < 20 && mounted.current; i += 1) {
        await sleep(1000);
        const { event } = await getEvent(token, id);
        const attempt = event.attempts.at(-1);
        if (attempt && mounted.current) setState({ phase: 'answered', id, attempt, status: event.status });
        if (FINISHED.includes(event.status)) return;
      }
    } catch (error) {
      if (mounted.current) setState({ phase: 'error', message: error.message });
    }
  }

  const { attempt } = state;
  const [title, meaning, color] = attempt ? OUTCOMES[classifyAttempt(attempt)] : [];

  return (
    <div className="rounded-xl border p-4" style={{ borderColor: '#bfe3df', background: '#f1f9f8' }}>
      <p className="m-0 text-[14px] font-bold">Saved. Events now go to <span className="mono">{host}</span></p>
      <button onClick={runTest} disabled={state.phase === 'waiting'} className="lift mt-3 min-h-11 w-full rounded-lg px-4 text-[15px] font-bold text-white disabled:opacity-60" style={{ background: '#087f78' }}>
        {state.phase === 'waiting' ? 'Waiting for your server…' : 'Send a test event to my server'}
      </button>

      {state.phase === 'answered' && (
        <div role="status" className="mt-3 text-[14px]">
          <p className="m-0 font-bold" style={{ color }}>{title}</p>
          <p className="m-0 mt-1" style={{ color: '#56636c' }}>{meaning}</p>
          <p className="mono m-0 mt-1 text-[13px]">HTTP {attempt.httpStatus ?? 'none'} in {attempt.durationMs} ms</p>
          {attempt.responseSnippet && <p className="mono m-0 mt-1 break-all text-[12px]" style={{ color: '#56636c' }}>{attempt.responseSnippet}</p>}
        </div>
      )}
      {state.phase === 'error' && <p role="alert" className="m-0 mt-3 text-[14px]" style={{ color: '#c62828' }}>{state.message}</p>}
    </div>
  );
}
