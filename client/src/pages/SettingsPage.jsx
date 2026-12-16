import { INK, SLATE, RULE, OK, BAD } from '../theme.js';

const rows = (health) => [
  ['API base URL', import.meta.env.VITE_API_URL ?? window.location.origin],
  ['Database', health?.db ?? 'unknown'],
  ['Uptime', health ? `${health.uptimeSeconds}s` : '—'],
  ['Poll interval', '1000 ms'],
];

/**
 * What the client is actually talking to. Useful when the demo misbehaves:
 * it answers "is it pointed at the right backend" without opening devtools.
 */
export default function SettingsPage({ health, settings, connected }) {
  return (
    <div className="px-5 py-6">
      <h1 className="m-0 text-[30px] font-bold tracking-tight" style={{ color: INK }}>
        Settings
      </h1>
      <p className="m-0 mt-1 text-[15px]" style={{ color: SLATE }}>
        Read-only. Receiver behaviour is changed in the Simulation Lab.
      </p>

      <dl className="m-0 mt-5 max-w-[560px]">
        <div
          className="flex items-baseline justify-between border-b py-2.5"
          style={{ borderColor: RULE }}
        >
          <dt className="text-[15px]">Backend</dt>
          <dd
            className="m-0 text-[15px] font-semibold"
            style={{ color: connected ? OK : BAD }}
          >
            {connected ? '✓ Connected' : '✕ Unreachable'}
          </dd>
        </div>

        {rows(health).map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-4 border-b py-2.5"
            style={{ borderColor: RULE }}
          >
            <dt className="text-[15px]">{label}</dt>
            <dd className="mono m-0 truncate text-[14px]" style={{ color: SLATE }}>
              {value}
            </dd>
          </div>
        ))}

        <div
          className="flex items-baseline justify-between border-b py-2.5"
          style={{ borderColor: RULE }}
        >
          <dt className="text-[15px]">Receiver mode</dt>
          <dd className="mono m-0 text-[14px]" style={{ color: SLATE }}>
            {settings?.receiverMode ?? '—'}
          </dd>
        </div>

        <div className="flex items-baseline justify-between py-2.5">
          <dt className="text-[15px]">Duplicate protection</dt>
          <dd className="mono m-0 text-[14px]" style={{ color: SLATE }}>
            {settings?.protection ? 'ON' : 'OFF'}
          </dd>
        </div>
      </dl>
    </div>
  );
}
