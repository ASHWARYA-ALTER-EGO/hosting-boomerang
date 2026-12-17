import { useState } from 'react';

import Card from './Card.jsx';
import { INK, SLATE, RULE, TEAL, TEAL_TINT, BAD, OK } from '../../theme.js';

const MODES = [
  ['healthy', 'Healthy', 'Does the work and answers.'],
  ['offline', 'Down', 'Refuses every request (503).'],
  ['slow', 'Slow', 'Answers after Boomerang has given up.'],
  ['rejects', 'Rejects', 'Answers 400. A final no.'],
  ['reply_lost', 'Reply lost', 'Does the work, then the answer never arrives.'],
];

function Choice({ active, onClick, title, note }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="min-h-11 flex-1 rounded-[6px] border px-3 py-2 text-left"
      style={{ borderColor: active ? TEAL : RULE, background: active ? TEAL_TINT : 'transparent' }}
    >
      <span className="block text-[14.5px] font-bold" style={{ color: INK }}>
        {title}
      </span>
      <span className="block text-[12.5px]" style={{ color: SLATE }}>
        {note}
      </span>
    </button>
  );
}

/**
 * Where events go: Boomerang's own catcher (which can be made to misbehave on
 * purpose) or any public URL the visitor types in. A rejected URL says why.
 */
export default function DestinationCard({ hook, onUpdate }) {
  const own = Boolean(hook.destinationUrl);
  const [url, setUrl] = useState(hook.destinationUrl ?? '');
  const [pickingOwn, setPickingOwn] = useState(own);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function apply(patch) {
    setBusy(true);
    setError(null);
    try {
      await onUpdate(patch);
      return true;
    } catch (failure) {
      setError(failure.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function chooseCatcher() {
    setPickingOwn(false);
    if (own) await apply({ destinationUrl: null });
  }

  const showOwn = pickingOwn || own;

  return (
    <Card title="Destination" aside={<span className="text-[12.5px]" style={{ color: SLATE }}>changeable at any time, even with events waiting</span>}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Choice active={!showOwn} onClick={chooseCatcher} title="Boomerang catcher" note="No server needed. You control how it behaves." />
        <Choice active={showOwn} onClick={() => setPickingOwn(true)} title="My own URL" note="Any public https address, such as your server or a webhook tester." />
      </div>

      {!showOwn && (
        <>
          <p className="eyebrow m-0 mb-2 mt-5">How the catcher behaves</p>
          <div className="grid gap-2 sm:grid-cols-5">
            {MODES.map(([mode, title, note]) => (
              <button
                key={mode}
                onClick={() => apply({ catcherMode: mode })}
                disabled={busy}
                aria-pressed={hook.catcherMode === mode}
                className="min-h-11 rounded-[6px] border px-2.5 py-2 text-left"
                style={{
                  borderColor: hook.catcherMode === mode ? TEAL : RULE,
                  background: hook.catcherMode === mode ? TEAL_TINT : 'transparent',
                }}
              >
                <span className="block text-[13.5px] font-bold" style={{ color: INK }}>
                  {title}
                </span>
                <span className="block text-[11.5px] leading-snug" style={{ color: SLATE }}>
                  {note}
                </span>
              </button>
            ))}
          </div>

          <button
            role="switch"
            aria-checked={hook.catcherIdempotent}
            onClick={() => apply({ catcherIdempotent: !hook.catcherIdempotent })}
            disabled={busy}
            className="mt-4 flex min-h-11 items-center gap-3 text-left"
          >
            <span
              aria-hidden
              className="relative inline-block h-6 w-11 shrink-0 rounded-full"
              style={{ background: hook.catcherIdempotent ? OK : '#b9c0c4', transition: 'background 160ms' }}
            >
              <span
                className="absolute top-0.5 h-5 w-5 rounded-full bg-white"
                style={{ left: hook.catcherIdempotent ? 22 : 2, transition: 'left 160ms', boxShadow: '0 1px 2px rgba(0,0,0,0.3)' }}
              />
            </span>
            <span>
              <span className="block text-[14.5px] font-bold" style={{ color: INK }}>
                Receiver checks the event id: {hook.catcherIdempotent ? 'on' : 'off'}
              </span>
              <span className="block text-[12.5px]" style={{ color: SLATE }}>
                Turn it off, then pick &ldquo;Reply lost&rdquo;, to watch a customer get charged twice.
              </span>
            </span>
          </button>
        </>
      )}

      {showOwn && (
        <form
          className="mt-5"
          onSubmit={async (e) => {
            e.preventDefault();
            await apply({ destinationUrl: url });
          }}
        >
          <label htmlFor="destination-url" className="eyebrow m-0 mb-2 block">
            Destination URL
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="destination-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-server.example.com/webhooks"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              className="mono min-h-11 min-w-0 flex-1 rounded-[6px] border px-3 text-[14px]"
              style={{ borderColor: error ? BAD : RULE, background: '#fff' }}
            />
            <button
              type="submit"
              disabled={busy || url.trim() === ''}
              className="min-h-11 rounded-[6px] px-5 text-[14.5px] font-semibold disabled:opacity-50"
              style={{ background: INK, color: '#fbfcfb' }}
            >
              {busy ? 'Checking…' : 'Use this URL'}
            </button>
          </div>
          <p className="m-0 mt-2 text-[12.5px]" style={{ color: SLATE }}>
            Boomerang POSTs your JSON with an <span className="mono">Idempotency-Key</span> and a signature. Only public addresses are
            allowed: anything pointing at a private network is refused, and redirects are not followed.
          </p>
        </form>
      )}

      {error && (
        <p role="alert" className="m-0 mt-3 border-l-4 px-3 py-2 text-[13.5px]" style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}>
          {error}
        </p>
      )}
    </Card>
  );
}
