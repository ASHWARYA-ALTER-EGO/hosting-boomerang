import { useState } from 'react';

import Card from './Card.jsx';
import { sendEvent } from '../../api/relay.js';
import { INK, SLATE, RULE, BAD, OK, PAPER } from '../../theme.js';

const newId = () => `order-${Math.random().toString(36).slice(2, 7)}`;
const payload = (id) => ({ orderId: id, amountPaise: 50000 });

function Action({ onClick, disabled, primary, children, note }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="lift min-h-11 rounded-[6px] border px-4 py-2 text-left disabled:opacity-50"
      style={primary ? { background: INK, borderColor: INK, color: PAPER } : { borderColor: RULE, color: INK }}
    >
      <span className="block text-[14.5px] font-bold">{children}</span>
      <span className="block text-[12px]" style={{ color: primary ? '#c9d3d1' : SLATE }}>
        {note}
      </span>
    </button>
  );
}

/**
 * Sends real requests to the visitor's own endpoint, the same way their
 * systems would. "Same id again" is how a duplicate is made on purpose.
 */
export default function SendPanel({ token, onSent }) {
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  async function run(work) {
    setBusy(true);
    setError(null);
    try {
      await work();
      await onSent();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  const sendOne = () =>
    run(async () => {
      const id = newId();
      const result = await sendEvent(token, payload(id), id);
      setLast(id);
      setMessage(`${id}: ${result.message}`);
    });

  const sendFive = () =>
    run(async () => {
      const ids = Array.from({ length: 5 }, newId);
      await Promise.all(ids.map((id) => sendEvent(token, payload(id), id)));
      setLast(ids.at(-1));
      setMessage('Five events sent at once.');
    });

  const repeat = () =>
    run(async () => {
      const result = await sendEvent(token, payload(last), last);
      setMessage(`${last}: ${result.message}`);
    });

  return (
    <Card title="Send events">
      <div className="grid gap-2 sm:grid-cols-3">
        <Action primary onClick={sendOne} disabled={busy} note="One new event">
          Send one
        </Action>
        <Action onClick={sendFive} disabled={busy} note="Five new events at once">
          Send five
        </Action>
        <Action onClick={repeat} disabled={busy || !last} note={last ? `Repeat ${last}` : 'Send one first'}>
          Send the same id again
        </Action>
      </div>

      <p className="m-0 mt-3 min-h-5 text-[13px]" role="status" style={{ color: message && !error ? OK : SLATE }}>
        {message ?? 'Each event is a real POST to your endpoint.'}
      </p>
      {error && (
        <p role="alert" className="m-0 mt-1 text-[13px]" style={{ color: BAD }}>
          {error}
        </p>
      )}
    </Card>
  );
}
