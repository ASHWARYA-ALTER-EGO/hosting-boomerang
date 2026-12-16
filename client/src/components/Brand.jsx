const TEAL = '#087f78';

/** The mark: a tram, because every event here travels a route. */
export function Logo({ size = 44, plain = false }) {
  const tram = (
    <g stroke={plain ? TEAL : '#fbfcfb'} strokeWidth="2.4" fill="none" strokeLinecap="round">
      <rect x="13" y="10" width="18" height="21" rx="5" />
      <line x1="13" y1="19" x2="31" y2="19" />
      <circle cx="18" cy="25" r="1.6" fill={plain ? TEAL : '#fbfcfb'} stroke="none" />
      <circle cx="26" cy="25" r="1.6" fill={plain ? TEAL : '#fbfcfb'} stroke="none" />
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
 * The mark: a boomerang mid-flight, with the arc it travelled behind it.
 *
 * The shape is a quarter annulus — two concentric arcs sharing a centre, 20
 * units out and 12.5 units in. That is what gives it two arms of equal length
 * meeting at an elbow. An earlier attempt drew it as one freehand curve and it
 * read as a shark fin, because a boomerang is defined by the notch between the
 * arms, not by its outline.
 *
 * It spins once on hover, and holds still for anyone who asked the system for
 * reduced motion.
 */
export function Mark({ size = 30, light = false, spin = true }) {
  const tint = light ? '#fbfcfb' : TEAL;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={spin ? 'boomerang-mark' : undefined}
    >
      {/* The flight path, trailing the throw. */}
      <g opacity="0.33">
        <path
          d="M7.5 27.2a13.5 13.5 0 0 0 12.2 1.6"
          fill="none"
          stroke={tint}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M3.4 22.6a17 17 0 0 0 2.1 3.6"
          fill="none"
          stroke={tint}
          strokeWidth="1.9"
          strokeLinecap="round"
          opacity="0.55"
        />
      </g>

      {/* The boomerang: outer arc out, inner arc back, rotated off the axis so
          it reads as thrown rather than as a corner bracket. */}
      <g transform="rotate(-18 16 16)">
        <path
          d="M5.4 26.6A20.6 20.6 0 0 1 26 6l0 6.6A14 14 0 0 0 12 26.6Z"
          fill={tint}
          stroke={tint}
          strokeWidth="2.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
