import { Mark } from './Brand.jsx';
import { PAPER, OK, BAD } from '../theme.js';

/**
 * A dark signage band, the way a station names itself before anything else.
 *
 * The whole interface is pale, so one deliberate block of ink at the top gives
 * the page a top edge and somewhere for the eye to start. It also carries the
 * only thing that is true on every screen: whether the backend is answering.
 */
export default function TopBar({ connected, loading }) {
  return (
    <header className="relative" style={{ background: '#182a36', color: PAPER }}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <Mark size={28} light />
          <span className="text-[23px] font-bold leading-none tracking-tight">Boomerang</span>
        </div>

        <span className="hidden h-6 w-px opacity-25 sm:block" style={{ background: PAPER }} />

        <p className="m-0 hidden text-[15px] opacity-70 sm:block">
          Failed events come back. Duplicates don&apos;t.
        </p>

        <p className="m-0 ml-auto flex items-center gap-2 text-[13px] opacity-85">
          <span
            aria-hidden
            className="inline-block h-2 w-2 rounded-full"
            style={{
              background: loading ? '#c9cdc7' : connected ? OK : BAD,
              boxShadow: connected && !loading ? `0 0 0 3px rgba(24,122,69,0.25)` : undefined,
            }}
          />
          <span className="figure">
            {loading ? 'connecting' : connected ? 'backend connected' : 'backend unreachable'}
          </span>
        </p>
      </div>

      {/* The route itself, running along the base of the signage band. */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: '#087f78' }} />
    </header>
  );
}
