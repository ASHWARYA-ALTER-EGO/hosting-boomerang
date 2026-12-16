/** The mark: a boomerang drawn as a returning loop with an arrowhead. */
export function Logo({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="19" fill="#e6f2f1" />
      <path
        d="M27 13a10 10 0 1 0 2.5 9"
        fill="none"
        stroke="#0b1f2a"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M22 8.5 L28.5 13 L22.5 17"
        fill="none"
        stroke="#0b1f2a"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <div className="flex items-center gap-3">
      <Logo />
      <div>
        <div className="text-[26px] font-bold leading-none tracking-tight">Boomerang</div>
        <div className="text-[14px] leading-tight" style={{ color: '#75818a' }}>
          Failed events come back, duplicates don&apos;t.
        </div>
      </div>
    </div>
  );
}
