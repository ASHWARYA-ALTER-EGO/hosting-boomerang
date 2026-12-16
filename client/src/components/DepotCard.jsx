const RULE = '#75818a';

/** Where events wait when the receiver is down. Counts only real events. */
export default function DepotCard({ waiting }) {
  if (!waiting || waiting.length === 0) return null;

  return (
    <aside
      className="flex items-center gap-3 rounded-lg border px-4 py-3"
      style={{ borderColor: '#ddd9cf' }}
    >
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <path d="M4 14 L17 5 L30 14" fill="none" stroke={RULE} strokeWidth="2.2" />
        <rect x="7" y="14" width="20" height="15" fill="none" stroke={RULE} strokeWidth="2.2" />
        <line x1="12" y1="20" x2="22" y2="20" stroke={RULE} strokeWidth="1.8" />
      </svg>
      <div>
        <div className="text-[15px] font-semibold">Depot</div>
        <div className="mono text-[13px]" style={{ color: RULE }}>
          {waiting.length} event{waiting.length === 1 ? '' : 's'} waiting
        </div>
      </div>
    </aside>
  );
}
