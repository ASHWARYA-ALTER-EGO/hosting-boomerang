import { INK, TEAL, SLATE, RULE, OK, BAD, PAPER } from '../theme.js';

const ITEMS = [
  { id: 'overview', label: 'Overview', note: 'What it claims' },
  { id: 'explorer', label: 'Event Explorer', note: 'One journey' },
  { id: 'lab', label: 'Simulation Lab', note: 'Break it' },
  { id: 'proof', label: 'Proof run', note: 'The evidence' },
  { id: 'settings', label: 'Settings', note: 'Connection' },
];

const STEP = 52;

function Chevron({ collapsed }) {
  return (
    <svg
      width="16"
      height="16"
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
 * The navigation rail, drawn as a route with a station for each section.
 *
 * Collapsing animates the width rather than swapping in a different element,
 * so the stations stay on screen and slide, and the page beside it reflows
 * against the same transition instead of jumping. The labels fade slightly
 * ahead of the width so text never gets caught mid-squeeze.
 */
export default function Sidebar({ route, onNavigate, connected, loading, collapsed, onToggle }) {
  const activeIndex = Math.max(
    0,
    ITEMS.findIndex((item) => item.id === route)
  );

  return (
    <nav
      aria-label="Sections"
      className="relative flex w-full min-w-0 shrink-0 gap-1 overflow-x-auto border-b px-4 py-2 md:flex-col md:gap-0 md:overflow-visible md:border-b-0 md:border-r md:px-0 md:py-7"
      style={{ borderColor: RULE }}
      data-collapsed={collapsed ? 'true' : 'false'}
    >
      <span
        aria-hidden
        className="absolute hidden md:block"
        style={{ left: 35, top: 44, width: 2, height: (ITEMS.length - 1) * STEP, background: RULE }}
      />
      <span
        aria-hidden
        className="absolute hidden md:block"
        style={{
          left: 35,
          top: 44,
          width: 2,
          height: activeIndex * STEP,
          background: TEAL,
          transition: 'height 300ms cubic-bezier(0.2,0.7,0.3,1)',
        }}
      />

      {ITEMS.map((item, index) => {
        const active = route === item.id;
        const passed = index <= activeIndex;

        return (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            aria-current={active ? 'page' : undefined}
            title={collapsed ? item.label : undefined}
            className="group relative flex min-h-11 shrink-0 items-center gap-3 whitespace-nowrap px-3 text-left md:h-[52px] md:min-h-0 md:gap-4 md:px-0 md:pl-[26px]"
          >
            <span
              aria-hidden
              className="relative z-10 hidden shrink-0 rounded-full md:block"
              style={{
                width: active ? 17 : 11,
                height: active ? 17 : 11,
                marginLeft: active ? 0 : 3,
                background: passed ? TEAL : PAPER,
                border: `2.5px solid ${passed ? TEAL : RULE}`,
                boxShadow: active ? '0 0 0 4px rgba(8,127,120,0.14)' : undefined,
                transition: 'all 200ms cubic-bezier(0.2,0.7,0.3,1)',
              }}
            />

            <span
              className="min-w-0 md:pr-4"
              style={{
                opacity: collapsed ? 0 : 1,
                // Fades out faster than it fades in, so collapsing feels
                // decisive and expanding feels unhurried.
                transition: collapsed
                  ? 'opacity 110ms ease'
                  : 'opacity 240ms ease 110ms',
              }}
            >
              <span
                className="block text-[15.5px] font-semibold leading-tight"
                style={{ color: active ? INK : SLATE }}
              >
                {item.label}
              </span>
              <span
                className="hidden text-[12px] leading-tight md:block"
                style={{ color: active ? TEAL : '#9aa3a9' }}
              >
                {item.note}
              </span>
            </span>
          </button>
        );
      })}

      <div className="mt-auto hidden md:block">
        <div
          className="px-6"
          style={{
            opacity: collapsed ? 0 : 1,
            pointerEvents: collapsed ? 'none' : undefined,
            transition: collapsed ? 'opacity 110ms ease' : 'opacity 240ms ease 110ms',
          }}
        >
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
              {new URL(import.meta.env.VITE_API_URL ?? window.location.origin).host}
            </p>
          </div>
        </div>

        <button
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          className="mt-4 flex h-11 w-full items-center gap-2 pl-[30px] text-[13px] font-semibold hover:bg-black/[0.03]"
          style={{ color: SLATE }}
        >
          <Chevron collapsed={collapsed} />
          <span
            style={{
              opacity: collapsed ? 0 : 1,
              transition: collapsed ? 'opacity 110ms ease' : 'opacity 240ms ease 110ms',
            }}
          >
            Collapse
          </span>
        </button>
      </div>
    </nav>
  );
}
