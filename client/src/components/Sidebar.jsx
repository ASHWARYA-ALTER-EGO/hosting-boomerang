import { INK, TEAL, SLATE, RULE, OK, BAD, TEAL_TINT } from '../theme.js';

// One small line icon per option, so the collapsed rail still says what is what.
const ICONS = {
  overview: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  explorer: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>
  ),
  lab: <path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3" />,
  proof: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12l3 3 5-6" />
    </>
  ),
  about: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
};

const ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'explorer', label: 'Event Explorer' },
  { id: 'lab', label: 'Simulation Lab' },
  { id: 'proof', label: 'Proof run' },
  { id: 'about', label: 'About' },
];

function Icon({ name, color }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0"
    >
      {ICONS[name]}
    </svg>
  );
}

function Chevron({ collapsed }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke={SLATE}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{
        transform: collapsed ? 'rotate(180deg)' : 'none',
        transition: 'transform 260ms cubic-bezier(0.2,0.7,0.3,1)',
      }}
    >
      <path d="M14 6l-6 6 6 6" />
    </svg>
  );
}

/**
 * The navigation: five separate options in a plain list.
 *
 * Collapsing animates the width, so the icons stay put and the page beside the
 * rail reflows against the same transition. Labels fade slightly ahead of the
 * width so text is never caught mid-squeeze.
 */
export default function Sidebar({ route, onNavigate, connected, loading, collapsed, onToggle }) {
  const fade = {
    opacity: collapsed ? 0 : 1,
    // Out faster than in, so collapsing feels decisive and expanding unhurried.
    transition: collapsed ? 'opacity 110ms ease' : 'opacity 240ms ease 110ms',
  };

  return (
    <nav
      aria-label="Sections"
      className="relative flex w-full min-w-0 shrink-0 gap-1 overflow-x-auto border-b px-4 py-2 md:flex-col md:gap-1 md:overflow-hidden md:border-b-0 md:border-r md:px-0 md:pb-6 md:pt-14"
      style={{ borderColor: RULE }}
      data-collapsed={collapsed ? 'true' : 'false'}
    >
      <button
        onClick={onToggle}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
        title={collapsed ? 'Expand' : 'Collapse'}
        className="absolute right-2 top-2 hidden h-8 w-8 items-center justify-center rounded-[6px] hover:bg-black/[0.055] md:flex"
      >
        <Chevron collapsed={collapsed} />
      </button>

      {ITEMS.map((item) => {
        const active = route === item.id;

        return (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            aria-current={active ? 'page' : undefined}
            title={collapsed ? item.label : undefined}
            className="flex min-h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-[8px] px-3 text-left hover:bg-black/[0.045] md:mx-3 md:h-11 md:min-h-0 md:px-[14px]"
            style={{ background: active ? TEAL_TINT : undefined }}
          >
            <span className="hidden md:block">
              <Icon name={item.id} color={active ? TEAL : SLATE} />
            </span>
            <span
              className="min-w-0 text-[15.5px] font-semibold leading-tight"
              style={{ color: active ? INK : SLATE, ...fade }}
            >
              {item.label}
            </span>
          </button>
        );
      })}

      <div className="mt-auto hidden md:block">
        <div className="px-6" style={{ ...fade, pointerEvents: collapsed ? 'none' : undefined }}>
          <div className="rule-mid pt-4">
            <p className="eyebrow m-0">Status</p>
            <p className="m-0 mt-1.5 flex items-center gap-2 text-[13px]" style={{ color: INK }}>
              <span
                aria-hidden
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ background: loading ? '#c9cdc7' : connected ? OK : BAD }}
              />
              {loading ? 'Connecting…' : connected ? 'Connected' : 'Unreachable'}
            </p>
            <p className="figure m-0 mt-1 truncate text-[11.5px]" style={{ color: SLATE }}>
              {new URL(import.meta.env.VITE_API_URL || window.location.origin).host}
            </p>
          </div>
        </div>
      </div>
    </nav>
  );
}
