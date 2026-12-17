import { useEffect, useState } from 'react';

import Icon from '../Icons.jsx';
import OwnUrlTester from './OwnUrlTester.jsx';

const INK = '#14262f';
const SLATE = '#56636c';
const TEAL = '#087f78';
const HAIR = '#dfe6e3';
const POWER_CUT_SECONDS = 10;

// Public test addresses, so nobody needs a server to try the own-URL option.
const EXAMPLES = [
  ['https://httpbin.org/post', 'Accepts everything'],
  ['https://httpbin.org/status/503', 'Always fails, so you see retries'],
  ['https://httpbin.org/status/400', 'Always refuses, so no retries'],
];

const PROBLEMS = [
  ['healthy', 'checkCircle', 'Working', 'Answers everything', '#187a45'],
  ['offline', 'power', 'Server down', 'Refuses connections', '#c62828'],
  ['reply_lost', 'wifiOff', 'Network drops', 'Reply never arrives', '#b7791f'],
  ['slow', 'clock', 'Very slow', 'Answers too late', '#b7791f'],
  ['rejects', 'ban', 'Refuses', 'Answers 400', '#c62828'],
];

function Choice({ active, icon, title, note, badge, onClick }) {
  return (
    <button onClick={onClick} aria-pressed={active} className="relative w-full border-2 p-3 text-left" style={{ borderColor: active ? TEAL : HAIR, background: active ? '#f1f9f8' : '#fff' }}>
      <span className="flex items-center gap-2.5">
        <span style={{ color: active ? TEAL : INK }}><Icon name={icon} /></span>
        <span className="text-[15px] font-bold">{title}</span>
        {badge && <span className="ml-auto px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: TEAL }}>{badge}</span>}
      </span>
      <span className="mt-0.5 block pl-[30px] text-[13px]" style={{ color: SLATE }}>{note}</span>
    </button>
  );
}

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** Step 3: choose where events go, and what goes wrong there. */
export default function DestinationPanel({ hook, onUpdate, onSent }) {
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

  // Counts a power cut down, then switches the receiver back on.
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

  function pickExample(address) {
    setUrl(address);
    apply({ destinationUrl: address });
  }

  return (
    <div className="flex flex-col gap-3">
      <Choice active={!useOwn} icon="server" title="Use the test receiver" note="Built in. You choose how it fails." onClick={chooseTestReceiver} />
      <p className="m-0 text-center text-[12.5px] font-bold" style={{ color: SLATE }}>or</p>
      <button
        onClick={() => setUseOwn(true)}
        aria-pressed={useOwn}
        className="lift flex w-full items-center gap-3 border-2 p-3 text-left text-white"
        style={{ borderColor: useOwn ? TEAL : INK, background: useOwn ? TEAL : INK }}
      >
        <Icon name="link" size={22} />
        <span className="min-w-0">
          <span className="block text-[15.5px] font-bold">Use my own server URL</span>
          <span className="block text-[12.5px] opacity-90">Send real events to your own server.</span>
        </span>
        <span className="ml-auto shrink-0"><Icon name="arrow" size={18} /></span>
      </button>

      {!useOwn && (
        <>
          <p className="m-0 mt-1 text-[13px] font-bold">Make it misbehave</p>
          <div className="grid grid-cols-2 gap-2">
            {PROBLEMS.map(([mode, icon, title, note, tone]) => {
              const active = hook.catcherMode === mode;
              return (
                <button key={mode} onClick={() => apply({ catcherMode: mode })} disabled={busy || secondsLeft > 0} aria-pressed={active} className=" border p-2.5 text-left disabled:opacity-60" style={{ borderColor: active ? tone : HAIR, background: active ? `${tone}14` : '#fff' }}>
                  <span className="flex items-center gap-1.5" style={{ color: tone }}><Icon name={icon} size={18} /><span className="text-[14px] font-bold" style={{ color: INK }}>{title}</span></span>
                  <span className="mt-0.5 block text-[12px] leading-tight" style={{ color: SLATE }}>{note}</span>
                </button>
              );
            })}
          </div>

          <button onClick={powerCut} disabled={busy || secondsLeft > 0} className="lift relative overflow-hidden border-2 p-3 text-left disabled:opacity-100" style={{ borderColor: '#b7791f', background: secondsLeft > 0 ? '#fbf1de' : '#fff' }}>
            <span className="flex items-center gap-2 text-[15px] font-bold" style={{ color: '#8a5a12' }}>
              <Icon name="bolt" /> {secondsLeft > 0 ? `Power is out. Back in ${secondsLeft}s` : 'Simulate a power cut'}
            </span>
            <span className="mt-0.5 block text-[12.5px]" style={{ color: SLATE }}>
              {secondsLeft > 0 ? 'Payments are waiting. Watch them get through when it returns.' : `Off for ${POWER_CUT_SECONDS} seconds, then back on by itself.`}
            </span>
            {secondsLeft > 0 && (
              <span className="absolute bottom-0 left-0 h-1 w-full origin-left" style={{ background: '#b7791f', animation: `drain ${POWER_CUT_SECONDS}s linear forwards` }} />
            )}
          </button>

          <label htmlFor="checks-id" className="flex cursor-pointer items-start gap-3">
            <input id="checks-id" type="checkbox" checked={hook.catcherIdempotent} onChange={() => apply({ catcherIdempotent: !hook.catcherIdempotent })} className="mt-1 h-5 w-5 shrink-0" />
            <span className="text-[14px] font-semibold leading-snug">
              Receiver ignores repeats
              <span className="block text-[12.5px] font-normal" style={{ color: SLATE }}>Untick it, pick Network drops, send a payment: the customer is charged twice.</span>
            </span>
          </label>
        </>
      )}

      {useOwn && (
        <>
          <form onSubmit={(e) => { e.preventDefault(); apply({ destinationUrl: url }); }} className="flex flex-col gap-2">
            <label htmlFor="destination-url" className="text-[13px] font-bold">Your server&rsquo;s address</label>
            <input id="destination-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://your-server.com/webhook" inputMode="url" autoComplete="off" spellCheck={false} className="mono min-h-11 border-2 px-3 text-[14px]" style={{ borderColor: error ? '#c62828' : TEAL }} />
            <button type="submit" disabled={busy || url.trim() === ''} className="min-h-11 border-2 text-[14.5px] font-bold disabled:opacity-40" style={{ borderColor: INK }}>{busy ? 'Checking…' : 'Save address'}</button>
          </form>

          {error && <p role="alert" className="m-0 px-3 py-2 text-[13px]" style={{ background: '#fdeceb', color: '#c62828' }}>{error}</p>}
          {hook.destinationUrl && <OwnUrlTester token={hook.token} host={hostOf(hook.destinationUrl)} onSent={onSent} />}

          <p className="m-0 text-[13px] font-bold">No server? Click one to try:</p>
          {EXAMPLES.map(([address, note]) => (
            <button key={address} onClick={() => pickExample(address)} disabled={busy} className=" border p-2.5 text-left" style={{ borderColor: HAIR }}>
              <span className="mono block text-[12.5px] font-semibold">{address}</span>
              <span className="block text-[12.5px]" style={{ color: SLATE }}>{note}</span>
            </button>
          ))}
          <p className="m-0 text-[12.5px]" style={{ color: SLATE }}>
            To watch requests arrive, get a free address at <a href="https://webhook.site" target="_blank" rel="noreferrer" style={{ color: TEAL }}>webhook.site</a>. Private network addresses are refused.
          </p>
        </>
      )}

      {!useOwn && error && <p role="alert" className="m-0 text-[13px]" style={{ color: '#c62828' }}>{error}</p>}
    </div>
  );
}
