import { INK, TEAL, SLATE, RULE, OK, BAD, TEAL_TINT } from '../theme.js';

const ITEMS = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'explorer', label: 'Event Explorer', icon: 'list' },
  { id: 'lab', label: 'Simulation Lab', icon: 'flask' },
  { id: 'proof', label: 'Proof run', icon: 'doc' },
  { id: 'settings', label: 'Settings', icon: 'gear' },
];

function Icon({ name, color }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  if (name === 'home')
    return (
      <svg {...common}>
        <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z" />
      </svg>
    );
  if (name === 'list')
    return (
      <svg {...common}>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M8 9h8M8 13h8M8 17h4" />
      </svg>
    );
  if (name === 'flask')
    return (
      <svg {...common}>
        <path d="M10 3v6L5 18a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 18l-5-9V3" />
        <path d="M9 3h6M7.5 14h9" />
      </svg>
    );
  if (name === 'doc')
    return (
      <svg {...common}>
        <path d="M6 3h8l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
        <path d="M14 3v4h4M9 12h6M9 16h6" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 14a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V20a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7.5 18.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H1.7a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 3.4 7.5" />
    </svg>
  );
}

/**
 * The left rail. On narrow screens it becomes a horizontal strip above the
 * content, so the same markup serves both without a second navigation.
 */
export default function Sidebar({ route, onNavigate, connected, loading }) {
  return (
    <nav
      aria-label="Sections"
      className="flex w-full min-w-0 shrink-0 gap-1 overflow-x-auto border-b px-3 py-2 md:w-[232px] md:flex-col md:gap-0.5 md:overflow-visible md:border-b-0 md:border-r md:px-3 md:py-5"
      style={{ borderColor: RULE }}
    >
      {ITEMS.map((item) => {
        const active = route === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            aria-current={active ? 'page' : undefined}
            className="flex min-h-11 shrink-0 items-center gap-3 rounded-[6px] px-3 text-[15px] font-medium whitespace-nowrap hover:bg-black/[0.035]"
            style={{
              background: active ? TEAL_TINT : 'transparent',
              color: active ? TEAL : INK,
            }}
          >
            <Icon name={item.icon} color={active ? TEAL : SLATE} />
            {item.label}
          </button>
        );
      })}

      <div
        className="mt-auto hidden border-t pt-4 md:block"
        style={{ borderColor: RULE }}
      >
        <p className="m-0 flex items-center gap-2 text-[13px]" style={{ color: SLATE }}>
          <span
            aria-hidden
            className="inline-block h-2 w-2 rounded-full"
            style={{ background: connected ? OK : BAD }}
          />
          {loading ? 'Connecting…' : connected ? 'Backend connected' : 'Backend unreachable'}
        </p>
        <p className="mono m-0 mt-1 text-[12px]" style={{ color: SLATE }}>
          {new URL(import.meta.env.VITE_API_URL ?? window.location.origin).host}
        </p>
      </div>
    </nav>
  );
}
