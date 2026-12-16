import { patchSettings } from '../api/settings.js';

const MODES = [
  ['healthy', 'Answers 200 and does the work'],
  ['offline', 'Answers 503, does nothing, retryable'],
  ['slow', 'Answers after the timeout, does nothing'],
  ['rejects', 'Answers 400, does nothing, no retry'],
  ['reply_lost', 'Does the work, then drops the reply'],
];

const RULE = '#75818a';

export default function Controls({ settings, onChange }) {
  if (!settings) return <p style={{ color: RULE }}>Loading controls…</p>;

  async function update(patch) {
    await patchSettings(patch);
    onChange?.();
  }

  return (
    <section>
      <h2 className="m-0 text-[15px] font-semibold uppercase tracking-wide">Receiver behaviour</h2>

      <div className="mt-2 flex flex-wrap gap-2">
        {MODES.map(([mode, description]) => {
          const active = settings.receiverMode === mode;
          return (
            <button
              key={mode}
              onClick={() => update({ receiverMode: mode })}
              title={description}
              aria-pressed={active}
              className="mono min-h-11 rounded-full border px-3 text-[14px]"
              style={{
                borderColor: active ? '#0b1f2a' : '#ddd9cf',
                background: active ? '#0b1f2a' : 'transparent',
                color: active ? '#faf9f5' : '#0b1f2a',
              }}
            >
              {mode}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[14px]" style={{ color: RULE }}>
        {MODES.find(([m]) => m === settings.receiverMode)?.[1]}
      </p>

      {/* The switch is a real track switch: it changes where the next train goes. */}
      <div className="mt-4 flex items-center gap-3 border-t pt-4" style={{ borderColor: '#e6e2d9' }}>
        <button
          role="switch"
          aria-checked={settings.protection}
          onClick={() => update({ protection: !settings.protection })}
          className="relative h-7 w-14 shrink-0 rounded-full border transition-colors"
          style={{
            borderColor: settings.protection ? '#187a45' : '#ddd9cf',
            background: settings.protection ? '#187a45' : '#f0efe9',
          }}
        >
          <span
            className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all"
            style={{ left: settings.protection ? 'calc(100% - 1.375rem)' : '0.125rem' }}
          />
        </button>
        <span className="font-semibold">
          Duplicate protection: {settings.protection ? 'ON' : 'OFF'}
        </span>
      </div>
      <p className="mt-1 text-[14px]" style={{ color: RULE }}>
        {settings.protection
          ? 'The receiver stores a dedupe key and refuses the same work twice.'
          : 'The key is omitted, so a retry can charge the customer again.'}
      </p>
    </section>
  );
}
