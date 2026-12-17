import { useEffect, useState } from 'react';

// Addresses a visitor can try straight away. Each one is a public test
// service, so nothing needs to be set up.
const EXAMPLES = [
  ['https://httpbin.org/post', 'Accepts everything'],
  ['https://httpbin.org/status/503', 'Always fails, so you see retries'],
  ['https://httpbin.org/status/400', 'Always refuses, so no retries'],
];

const PROBLEMS = [
  ['healthy', 'Working', 'Answers every request'],
  ['offline', 'Server down', 'Refuses connections'],
  ['reply_lost', 'Network drops', 'Does the work, reply never arrives'],
  ['slow', 'Very slow', 'Answers after Boomerang gave up'],
  ['rejects', 'Refuses', 'Answers 400, a final no'],
];

const POWER_CUT_SECONDS = 10;
const LIGHT = '#182a36';
const MUTED = '#56636c';
const EDGE = '#d8dad5';
const GLOW = '#087f78';

function Tab({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="min-h-10 flex-1 rounded-[6px] px-2 text-[14px] font-bold"
      style={{ background: active ? GLOW : 'transparent', color: active ? '#ffffff' : LIGHT, border: `1px solid ${active ? GLOW : EDGE}` }}
    >
      {children}
    </button>
  );
}

/**
 * Step 3. Choose where events are delivered, and what goes wrong there.
 * "Power cut" switches the test receiver off and brings it back on its own,
 * so the recovery can be watched without touching anything.
 */
export default function DestinationPanel({ hook, onUpdate }) {
  const [useOwn, setUseOwn] = useState(Boolean(hook.destinationUrl));
  const [url, setUrl] = useState(hook.destinationUrl ?? '');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  async function apply(patch) {
    setBusy(true);
    setError(null);
    try {
      await onUpdate(patch);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  // Counts the power cut down, then switches the receiver back on.
  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => {
      if (secondsLeft === 1) onUpdate({ catcherMode: 'healthy' }).catch(() => {});
      setSecondsLeft(secondsLeft - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, onUpdate]);

  function powerCut() {
    apply({ catcherMode: 'offline' });
    setSecondsLeft(POWER_CUT_SECONDS);
  }

  async function chooseTestReceiver() {
    setUseOwn(false);
    if (hook.destinationUrl) await apply({ destinationUrl: null });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Tab active={!useOwn} onClick={chooseTestReceiver}>
          Test receiver
        </Tab>
        <Tab active={useOwn} onClick={() => setUseOwn(true)}>
          My own URL
        </Tab>
      </div>

      {!useOwn && (
        <>
          <p className="m-0 text-[13px]" style={{ color: MUTED }}>
            Built in, no setup. Make it misbehave:
          </p>
          <div className="flex flex-col gap-1.5">
            {PROBLEMS.map(([mode, title, note]) => {
              const active = hook.catcherMode === mode;
              return (
                <button
                  key={mode}
                  onClick={() => apply({ catcherMode: mode })}
                  disabled={busy}
                  aria-pressed={active}
                  className="rounded-[6px] border px-3 py-2 text-left"
                  style={{ borderColor: active ? GLOW : EDGE, background: active ? '#e6f2f1' : 'transparent', color: LIGHT }}
                >
                  <span className="text-[14px] font-bold">{title}</span>
                  <span className="ml-2 text-[12.5px]" style={{ color: MUTED }}>
                    {note}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            onClick={powerCut}
            disabled={busy || secondsLeft > 0}
            className="lift min-h-11 rounded-[6px] border px-3 text-left disabled:opacity-60"
            style={{ borderColor: '#b7791f', color: '#b7791f' }}
          >
            <span className="block text-[14px] font-bold">
              {secondsLeft > 0 ? `Power cut. Back on in ${secondsLeft}s` : 'Simulate a power cut'}
            </span>
            <span className="block text-[12.5px]" style={{ color: MUTED }}>
              Off for {POWER_CUT_SECONDS} seconds, then back on by itself
            </span>
          </button>

          <label htmlFor="checks-id" className="flex cursor-pointer items-start gap-3 pt-1">
            <input
              id="checks-id"
              type="checkbox"
              checked={hook.catcherIdempotent}
              onChange={() => apply({ catcherIdempotent: !hook.catcherIdempotent })}
              className="mt-1 h-5 w-5 shrink-0"
            />
            <span className="text-[13.5px] leading-snug" style={{ color: LIGHT }}>
              Receiver ignores repeats
              <span className="block text-[12.5px]" style={{ color: MUTED }}>
                Untick it, pick &ldquo;Network drops&rdquo;, and a customer gets charged twice.
              </span>
            </span>
          </label>
        </>
      )}

      {useOwn && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            apply({ destinationUrl: url });
          }}
          className="flex flex-col gap-3"
        >
          <label htmlFor="destination-url" className="text-[13px]" style={{ color: MUTED }}>
            Paste any public web address. Boomerang will POST each event to it.
          </label>
          <input
            id="destination-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://your-server.com/webhook"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            className="mono min-h-11 rounded-[6px] border px-3 text-[14px]"
            style={{ borderColor: error ? '#c62828' : EDGE, background: '#ffffff', color: LIGHT }}
          />
          <button
            type="submit"
            disabled={busy || url.trim() === ''}
            className="min-h-11 rounded-[6px] text-[14.5px] font-bold disabled:opacity-40"
            style={{ background: GLOW, color: '#ffffff' }}
          >
            {busy ? 'Checking…' : 'Use this address'}
          </button>

          <p className="m-0 text-[13px]" style={{ color: MUTED }}>
            Not sure what to use? Try one of these:
          </p>
          {EXAMPLES.map(([example, note]) => (
            <button
              key={example}
              type="button"
              onClick={() => setUrl(example)}
              className="rounded-[6px] border px-3 py-2 text-left"
              style={{ borderColor: EDGE, color: LIGHT }}
            >
              <span className="mono block text-[12.5px]">{example}</span>
              <span className="block text-[12.5px]" style={{ color: MUTED }}>
                {note}
              </span>
            </button>
          ))}
          <p className="m-0 text-[12.5px]" style={{ color: MUTED }}>
            Want to see requests arrive? Get a free address at{' '}
            <a href="https://webhook.site" target="_blank" rel="noreferrer" style={{ color: GLOW }}>
              webhook.site
            </a>{' '}
            and paste it above. Addresses on a private network are refused.
          </p>
        </form>
      )}

      {error && (
        <p role="alert" className="m-0 rounded-[6px] px-3 py-2 text-[13px]" style={{ background: '#fdeceb', color: '#c62828' }}>
          {error}
        </p>
      )}
    </div>
  );
}
