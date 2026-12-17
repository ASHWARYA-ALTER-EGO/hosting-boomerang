import { useState } from 'react';

import { sendEvent } from '../../api/relay.js';

const TEAL = '#087f78';
const INK = '#182a36';

const newId = () => `order-${Math.random().toString(36).slice(2, 7)}`;

// What can be sent. Boomerang does not care what is inside, so any JSON works.
const KINDS = [
  { id: 'payment', label: 'Payment', make: (id) => ({ orderId: id, amountPaise: 50000 }) },
  { id: 'order', label: 'Order', make: (id) => ({ orderId: id, item: 'Steel kettle', quantity: 2 }) },
  { id: 'signup', label: 'Signup', make: (id) => ({ userId: id, email: 'asha@example.com', plan: 'free' }) },
  { id: 'json', label: 'My JSON' },
];

const STARTER_JSON = '{\n  "message": "hello"\n}';

function Action({ onClick, disabled, title, note, primary }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="lift w-full border px-4 py-3 text-left disabled:opacity-40"
      style={{
        borderColor: primary ? TEAL : '#d8dad5',
        background: primary ? TEAL : 'transparent',
        color: primary ? '#ffffff' : INK,
      }}
    >
      <span className="block text-[16px] font-bold">{title}</span>
      <span className="block text-[13px]" style={{ color: primary ? '#ffffff' : '#56636c' }}>
        {note}
      </span>
    </button>
  );
}

/** Step 1. */
export default function SendPanel({ token, onSent }) {
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(null);
  const [kind, setKind] = useState('payment');
  const [jsonText, setJsonText] = useState(STARTER_JSON);
  const [message, setMessage] = useState('Pick what to send, then press a button. Each one is a real request.');
  const [problem, setProblem] = useState(null);

  // The body for a new event. A JSON error is shown next to the box, not thrown.
  function makeBody(id) {
    if (kind !== 'json') return KINDS.find((item) => item.id === kind).make(id);
    const body = JSON.parse(jsonText);
    if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new Error('Your JSON must be an object, like { "a": 1 }.');
    return body;
  }

  async function run(work) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      if (error instanceof SyntaxError) setProblem('That is not valid JSON. Check the commas and quotes.');
      else if (kind === 'json' && error.message.startsWith('Your JSON')) setProblem(error.message);
      else setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  const sendOne = () =>
    run(async () => {
      const id = newId();
      const body = makeBody(id);
      await sendEvent(token, body, id);
      setLast({ id, body });
      onSent(id);
      setMessage(`Sent ${id}. Watch it travel on the map.`);
    });

  const sendFive = () =>
    run(async () => {
      const sent = Array.from({ length: 5 }, () => {
        const id = newId();
        return { id, body: makeBody(id) };
      });
      await Promise.all(sent.map(({ id, body }) => sendEvent(token, body, id)));
      setLast(sent[4]);
      onSent(sent[4].id);
      setMessage('Sent 5 events at the same moment.');
    });

  const sendDuplicate = () =>
    run(async () => {
      const result = await sendEvent(token, last.body, last.id);
      onSent(last.id);
      setMessage(result.duplicate ? `${last.id} was already stored, so it was not queued twice.` : `Sent ${last.id}.`);
    });

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="m-0 mb-1.5 text-[13px] font-bold">What to send</p>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Kind of event">
          {KINDS.map((item) => (
            <button
              key={item.id}
              onClick={() => setKind(item.id)}
              aria-pressed={kind === item.id}
              className="min-h-9 border px-2 text-[13.5px] font-bold"
              style={{ borderColor: kind === item.id ? TEAL : '#d8dad5', background: kind === item.id ? '#e3f1ef' : '#fff', color: INK }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {kind === 'json' && (
          <div className="mt-2">
            <label htmlFor="own-json" className="sr-only">Your JSON</label>
            <textarea
              id="own-json"
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={4}
              spellCheck={false}
              className="mono w-full border-2 p-2 text-[12.5px]"
              style={{ borderColor: problem ? '#c62828' : TEAL }}
            />
            {problem && <p role="alert" className="m-0 text-[12.5px]" style={{ color: '#c62828' }}>{problem}</p>}
          </div>
        )}
      </div>

      <Action primary onClick={sendOne} disabled={busy} title="Send 1 event" note="Watch a single one travel" />
      <Action onClick={sendFive} disabled={busy} title="Send 5 at once" note="See several travel together" />
      <Action
        onClick={sendDuplicate}
        disabled={busy || !last}
        title="Send a duplicate"
        note={last ? `Repeats ${last.id}` : 'Send one first'}
      />
      <p role="status" className="m-0 min-h-10 text-[13px] leading-snug" style={{ color: '#56636c' }}>
        {message}
      </p>
    </div>
  );
}
