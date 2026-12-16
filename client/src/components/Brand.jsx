const TEAL = '#087f78';

/** The mark: a tram, because every event here travels a route. */
export function Logo({ size = 44, plain = false }) {
  const tram = (
    <g stroke={plain ? TEAL : '#faf9f5'} strokeWidth="2.4" fill="none" strokeLinecap="round">
      <rect x="13" y="10" width="18" height="21" rx="5" />
      <line x1="13" y1="19" x2="31" y2="19" />
      <circle cx="18" cy="25" r="1.6" fill={plain ? TEAL : '#faf9f5'} stroke="none" />
      <circle cx="26" cy="25" r="1.6" fill={plain ? TEAL : '#faf9f5'} stroke="none" />
      <line x1="16" y1="31" x2="13" y2="35" />
      <line x1="28" y1="31" x2="31" y2="35" />
      <line x1="22" y1="5" x2="22" y2="10" />
    </g>
  );

  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
      {!plain && <rect x="0" y="0" width="44" height="44" rx="12" fill={TEAL} />}
      {tram}
    </svg>
  );
}

export function Wordmark() {
  return (
    <div className="flex items-center gap-3">
      <Logo size={38} />
      <div className="text-[30px] font-bold leading-none tracking-tight">Boomerang</div>
    </div>
  );
}

/**
 * The mark used in the header: two linked loops drawn as one continuous
 * stroke. It reads as a boomerang returning on itself, which is the product in
 * one glyph, and it stays legible down to 16px because it is a single path at
 * an even weight.
 */
export function Mark({ size = 30, light = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M11.6 9.2c3.1 0 5 2.2 5.6 4.6.7 2.8 2.6 5.4 5.9 5.4 2.6 0 4.4-1.9 4.4-4.4s-1.8-4.4-4.4-4.4c-3.3 0-5.2 2.6-5.9 5.4-.6 2.4-2.5 4.6-5.6 4.6-2.6 0-4.5-1.9-4.5-4.4s1.9-4.8 4.5-4.8z"
        fill="none"
        stroke={light ? '#faf9f5' : TEAL}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
