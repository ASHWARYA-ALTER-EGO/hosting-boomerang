import { useState } from 'react';
import { patchSettings as updateSettings } from '../api/settings.js';
import { INK, SLATE, RULE, TEAL, OK, BAD, PAPER, OK_TINT } from '../theme.js';
import SendEvent from '../components/SendEvent.jsx';
import StormTools from '../components/StormTools.jsx';

const MODES = [
  { id: 'healthy', label: 'Healthy', icon: 'check', note: 'Answers 200 and does the work.' },
  { id: 'offline', label: 'Offline', icon: 'off', note: 'Refuses with 503. Boomerang retries.' },
  { id: 'slow', label: 'Slow', icon: 'clock', note: 'Answers too late. The delivery times out.' },
  { id: 'rejects', label: 'Rejects', icon: 'cross', note: 'Answers 400. Final, never retried.' },
  { id: 'reply_lost', label: 'Reply Lost', icon: 'eye', note: 'Does the work, then drops the reply.' },
];

function ModeIcon({ name, color }) {
  const p = {
    width: 17,
    height: 17,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };
  if (name === 'check')
    return (
      <svg {...p}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12 2.5 2.5 4.5-5" />
      </svg>
    );
  if (name === 'off')
    return (
      <svg {...p}>
        <path d="M2 8.8a16 16 0 0 1 20 0M5 12.5a11 11 0 0 1 14 0M8.5 16a6 6 0 0 1 7 0" />
        <path d="M12 20h.01M3 3l18 18" />
      </svg>
    );
  if (name === 'clock')
    return (
      <svg {...p}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5V12l3 2" />
      </svg>
    );
  if (name === 'cross')
    return (
      <svg {...p}>
        <circle cx="12" cy="12" r="9" />
        <path d="m9 9 6 6m0-6-6 6" />
      </svg>
    );
  return (
    <svg {...p}>
      <path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.8" />
      <path d="M9.4 5.3A9.6 9.6 0 0 1 12 5c5 0 9 4.5 9 7a11 11 0 0 1-2.4 3.7M6.2 6.6A11.6 11.6 0 0 0 3 12c0 2.5 4 7 9 7a9.6 9.6 0 0 0 3.2-.5" />
    </svg>
  );
}

/**
 * Where the interviewer provokes failures.
 *
 * Every control writes to the backend and then waits for the refreshed
 * settings before it shows a new state, so the interface never claims a change
 * the server has not accepted.
 */
export default function SimulationLab({ settings, onChanged }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  const mode = settings?.receiverMode ?? 'healthy';
  const protection = settings?.protection ?? true;
  const active = MODES.find((m) => m.id === mode) ?? MODES[0];

  async function change(patch, key) {
    setBusy(key);
    setError(null);
    try {
      await updateSettings(patch);
      await onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="px-5 py-8 md:px-10">
      <p className="eyebrow m-0 mb-3">Controls</p>
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <h1 className="display m-0 text-[44px]" style={{ color: INK }}>
          Simulation Lab
        </h1>
        <p className="m-0 text-[15px]" style={{ color: SLATE }}>
          Provoke failures, retries and duplicates against the real backend.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 border-l-4 px-3 py-2 text-[14px]"
          style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}
        >
          {error}
        </p>
      )}

      <div
        className="mt-5 grid gap-x-8 gap-y-6 border-t pt-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
        style={{ borderColor: RULE }}
      >
        <section>
          <h2 className="display m-0 text-[28px]" style={{ color: INK }}>
            Receiver mode
          </h2>

          <div role="radiogroup" aria-label="Receiver mode" className="mt-3 flex flex-wrap gap-2">
            {MODES.map((item) => {
              const on = item.id === mode;
              return (
                <button
                  key={item.id}
                  role="radio"
                  aria-checked={on}
                  disabled={busy === 'mode'}
                  onClick={() => change({ receiverMode: item.id }, 'mode')}
                  className="lift flex min-h-11 items-center gap-2 rounded-[6px] border px-3.5 text-[14.5px] font-semibold disabled:opacity-60"
                  style={{
                    borderColor: on ? TEAL : RULE,
                    background: on ? TEAL : PAPER,
                    color: on ? PAPER : INK,
                  }}
                >
                  <ModeIcon name={item.icon} color={on ? PAPER : SLATE} />
                  {item.label}
                </button>
              );
            })}
          </div>

          <p className="m-0 mt-2.5 text-[14px]" style={{ color: SLATE }} aria-live="polite">
            {active.note}
          </p>
        </section>

        <section className="lg:border-l lg:pl-8" style={{ borderColor: RULE }}>
          <h2 className="display m-0 text-[28px]" style={{ color: INK }}>
            Duplicate protection
          </h2>

          <div className="mt-3 flex items-center gap-3">
            <button
              role="switch"
              aria-checked={protection}
              aria-label="Duplicate protection"
              disabled={busy === 'protection'}
              onClick={() => change({ protection: !protection }, 'protection')}
              className="relative h-[34px] w-[62px] shrink-0 rounded-full border transition-colors disabled:opacity-60"
              style={{
                background: protection ? OK : '#c9ccc7',
                borderColor: protection ? OK : '#b4b8b2',
              }}
            >
              <span
                aria-hidden
                className="absolute top-[3px] h-[26px] w-[26px] rounded-full bg-white transition-[left] duration-200"
                style={{ left: protection ? 32 : 3 }}
              />
            </button>

            <span
              className="mono rounded-[4px] px-2.5 py-1 text-[15px] font-bold"
              style={{
                background: protection ? OK_TINT : '#efe9e4',
                color: protection ? OK : SLATE,
              }}
            >
              {protection ? 'ON' : 'OFF'}
            </span>
          </div>

          <p className="m-0 mt-2.5 text-[14px]" style={{ color: SLATE }}>
            {protection
              ? 'The receiver stores a dedupe key and refuses the same work twice.'
              : 'The receiver does not check the event id. A retry will charge again.'}
          </p>
        </section>
      </div>

      <div
        className="mt-8 grid gap-x-8 gap-y-8 border-t pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
        style={{ borderColor: RULE }}
      >
        <SendEvent onSent={onChanged} />
        <div className="lg:border-l lg:pl-8" style={{ borderColor: RULE }}>
          <StormTools onChanged={onChanged} />
        </div>
      </div>
    </div>
  );
}
