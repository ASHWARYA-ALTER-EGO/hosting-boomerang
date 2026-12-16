import { patchSettings } from '../api/settings.js';

const MODES = [
  ['healthy', 'Answers 200 and does the work'],
  ['offline', 'Answers 503, does nothing, retryable'],
  ['slow', 'Answers after the timeout, does nothing'],
  ['rejects', 'Answers 400, does nothing, no retry'],
  ['reply_lost', 'Does the work, then drops the reply'],
];

export default function Controls({ settings, onChange }) {
  if (!settings) return <p>Loading controls…</p>;

  async function update(patch) {
    await patchSettings(patch);
    onChange?.();
  }

  return (
    <section className="space-y-3">
      <h2 className="font-semibold">2. Choose how the receiver behaves</h2>

      <fieldset className="space-y-1">
        <legend className="sr-only">Receiver mode</legend>
        {MODES.map(([mode, description]) => (
          <label key={mode} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="radio"
              name="receiverMode"
              checked={settings.receiverMode === mode}
              onChange={() => update({ receiverMode: mode })}
            />
            <span className="font-mono">{mode}</span>
            <span className="text-slate-500">— {description}</span>
          </label>
        ))}
      </fieldset>

      <label className="flex min-h-11 items-center gap-2 border-t pt-3 text-sm">
        <input
          type="checkbox"
          checked={settings.protection}
          onChange={(e) => update({ protection: e.target.checked })}
        />
        <span className="font-semibold">
          Duplicate protection: {settings.protection ? 'ON' : 'OFF'}
        </span>
      </label>
      <p className="text-xs text-slate-500">
        On, the receiver stores a dedupe key and refuses to do the same work twice. Off, the key is
        omitted and a retry can charge again.
      </p>
    </section>
  );
}
