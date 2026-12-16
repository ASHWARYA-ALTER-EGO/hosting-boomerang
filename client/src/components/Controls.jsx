import { patchSettings } from '../api/settings.js';

const MODES = [
  ['healthy', 'Healthy', 'Answers 200 and does the work'],
  ['offline', 'Offline', 'Answers 503, does nothing, retryable'],
  ['slow', 'Slow', 'Answers after the timeout, does nothing'],
  ['rejects', 'Rejects', 'Answers 400, does nothing, no retry'],
  ['reply_lost', 'Reply Lost', 'Does the work, then drops the reply'],
];

const RULE = '#75818a';
const HAIR = '#e6e2d9';

export default function Controls({ settings, onChange }) {
  if (!settings) return <p style={{ color: RULE }}>Loading controls…</p>;

  async function update(patch) {
    await patchSettings(patch);
    onChange?.();
  }

  const current = MODES.find(([m]) => m === settings.receiverMode);

  return (
    <section className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[15px] font-semibold">Receiver mode</span>
          <div
            className="flex flex-wrap gap-1 rounded-full border p-1"
            role="group"
            aria-label="Receiver mode"
          >
            {MODES.map(([mode, label, description]) => {
              const active = settings.receiverMode === mode;
              return (
                <button
                  key={mode}
                  onClick={() => update({ receiverMode: mode })}
                  title={description}
                  aria-pressed={active}
                  className="min-h-11 rounded-full px-3 text-[14px] font-medium"
                  style={{
                    background: active ? '#087f78' : 'transparent',
                    color: active ? '#fbfcfb' : '#182a36',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <p className="mt-1 text-[13px]" style={{ color: RULE }}>
          {current?.[2]}
        </p>
      </div>

      <div>
        <div className="flex items-center gap-3">
          <span className="text-[15px] font-semibold">Duplicate protection</span>
          <button
            role="switch"
            aria-checked={settings.protection}
            aria-label="Duplicate protection"
            onClick={() => update({ protection: !settings.protection })}
            className="relative h-8 w-16 shrink-0 rounded-full border transition-colors"
            style={{
              borderColor: settings.protection ? '#187a45' : HAIR,
              background: settings.protection ? '#187a45' : '#efeee8',
            }}
          >
            <span
              className="absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all"
              style={{ left: settings.protection ? 'calc(100% - 1.625rem)' : '0.125rem' }}
            />
          </button>
          <span className="mono text-[14px] font-semibold">
            {settings.protection ? 'ON' : 'OFF'}
          </span>
        </div>
        <p className="mt-1 max-w-[34ch] text-[13px]" style={{ color: RULE }}>
          {settings.protection
            ? 'The gate stores a dedupe key and refuses the same work twice.'
            : 'No key is stored, so a retry can charge the customer again.'}
        </p>
      </div>
    </section>
  );
}
