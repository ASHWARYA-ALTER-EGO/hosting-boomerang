import { Mark } from './Brand.jsx';
import { INK, SLATE, RULE, OK, BAD } from '../theme.js';

/** The header strip: identity, tagline, and whether the backend is answering. */
export default function TopBar({ connected, loading }) {
  return (
    <header
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-5 py-3"
      style={{ borderColor: RULE }}
    >
      <div className="flex items-center gap-2.5">
        <Mark size={30} />
        <span className="text-[22px] font-bold tracking-tight" style={{ color: INK }}>
          Boomerang
        </span>
      </div>

      <span className="hidden h-5 w-px sm:block" style={{ background: RULE }} />

      <p className="m-0 text-[15px]" style={{ color: SLATE }}>
        Webhook recovery and duplicate protection
      </p>

      <p
        className="m-0 ml-auto flex items-center gap-2 text-[13px] md:hidden"
        style={{ color: SLATE }}
      >
        <span
          aria-hidden
          className="inline-block h-2 w-2 rounded-full"
          style={{ background: connected ? OK : BAD }}
        />
        {loading ? 'Connecting…' : connected ? 'Connected' : 'Unreachable'}
      </p>
    </header>
  );
}
