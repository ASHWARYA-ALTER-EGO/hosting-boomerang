import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

import { useOrientation } from '../hooks/useOrientation.js';

const LOOP_SECONDS = 14;

// Where everything sits, in each SVG's own units. A is where the letter
// leaves the shop, B is the server's door, C is the Boomerang desk.
const LAYOUTS = {
  horizontal: {
    box: '0 0 1200 380',
    A: [205, 228], B: [985, 228], C: [600, 228], bend: [800, 410],
    shop: [30, 30], desk: [530, 80], server: [1020, 10],
    labels: { shop: [105, 186], desk: [600, 186], server: [1080, 186] },
    stamps: { sent: [300, 92], refused: [860, 92], kept: [430, 316], delivered: [860, 92] },
    ground: true,
  },
  vertical: {
    box: '0 60 360 740',
    A: [100, 200], B: [100, 650], C: [100, 395], bend: [-40, 525],
    shop: [170, 70], desk: [190, 355], server: [200, 600],
    labels: { shop: [245, 224], desk: [260, 459], server: [260, 774] },
    stamps: { sent: [255, 272], refused: [250, 558], kept: [250, 497], delivered: [250, 558] },
    ground: false,
  },
};

const TONES = {
  ink: { stroke: 'stroke-ink', fill: 'fill-ink' },
  route: { stroke: 'stroke-route', fill: 'fill-route' },
  bad: { stroke: 'stroke-bad', fill: 'fill-bad' },
  warn: { stroke: 'stroke-warn', fill: 'fill-warn' },
  ok: { stroke: 'stroke-ok', fill: 'fill-ok' },
};

const point = (a, control, b, t) => [
  (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * control[0] + t ** 2 * b[0],
  (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * control[1] + t ** 2 * b[1],
];

const clamp = (n) => Math.min(1, Math.max(0, n));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// Where the letter is at a moment of the loop (0 to 1), and how far it leans.
// Each leg eases in and out, so it speeds up and settles instead of sliding.
function letterAt(p, { A, B, C, bend }) {
  const leg = (from, to) => ease(clamp((p - from) / (to - from)));
  if (p < 0.3) return { at: mix(A, B, leg(0.04, 0.3)), lean: 0 };
  if (p < 0.62) {
    const t = leg(0.36, 0.56);
    return { at: point(B, bend, C, t), lean: Math.sin(t * Math.PI) * -14 };
  }
  return { at: mix(C, B, leg(0.62, 0.86)), lean: 0 };
}

// 0 before `from`, 1 between `from` and `to`, then back to 0, each change smooth.
const visible = (p, from, to) => ease(clamp((p - from) / 0.04)) * (1 - ease(clamp((p - to) / 0.03)));

// Runs one clock for the whole drawing and calls `draw` with the loop position.
function useLoop(seconds, active, draw) {
  const latest = useRef(draw);
  useEffect(() => {
    latest.current = draw;
  });

  useEffect(() => {
    if (!active) return undefined;
    let frame;
    let start;
    const tick = (now) => {
      start ??= now;
      latest.current(((now - start) / 1000 / seconds) % 1);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seconds, active]);
}

// Marks a part that shows from one moment of the loop to another. The clock finds it by these attributes.
function Between({ from, to, still, children }) {
  if (still) return <g>{children}</g>;
  return (
    <g opacity="0" data-from={from} data-to={to} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
      {children}
    </g>
  );
}

function Shop({ at }) {
  return (
    <g transform={`translate(${at[0]} ${at[1]})`} className="stroke-ink fill-none" strokeWidth="2.5" strokeLinejoin="miter">
      <path d="M0 50 H150 V130 H0 Z" />
      <path d="M-8 50 H158 L148 78 L133 50 L118 78 L103 50 L88 78 L73 50 L58 78 L43 50 L28 78 L13 50 L2 78" />
      <path d="M12 86 H82 V112 H12 Z M47 86 V112 M12 99 H82" />
      <path d="M108 86 H138 V130 H108 Z" />
      <path d="M40 22 H110 V46 H40 Z M75 46 V50" className="stroke-route" />
    </g>
  );
}

function Desk({ at }) {
  return (
    <g transform={`translate(${at[0]} ${at[1]})`} className="stroke-ink fill-none" strokeWidth="2.5">
      <path d="M0 0 H140 V80 H0 Z M35 0 V80 M70 0 V80 M105 0 V80 M0 40 H140" />
      <path d="M40 -10 Q70 -38 100 -10" className="stroke-route" strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

function Server({ at, still }) {
  return (
    <g transform={`translate(${at[0]} ${at[1]})`} className="stroke-ink fill-none" strokeWidth="2.5">
      <path d="M0 0 H120 V150 H0 Z" />
      <path d="M10 12 H110 V50 H10 Z M10 58 H110 V96 H10 Z M10 104 H110 V138 H10 Z" />
      <path d="M22 31 H70 M22 77 H70 M22 121 H70 M90 26 H98 V34 H90 Z M90 72 H98 V80 H90 Z M90 116 H98 V124 H90 Z" />
      {!still && (
        <Between from={0.3} to={0.6}>
          <path d="M-8 -8 L128 158 M128 -8 L-8 158" className="stroke-bad" strokeWidth="4" />
        </Between>
      )}
    </g>
  );
}

// A rubber stamp: a ring for the postmark, a double-ruled box for the rest.
function Stamp({ at, tone, turn = 0, title, time, ring = false }) {
  const { stroke, fill } = TONES[tone];
  return (
    <g transform={`translate(${at[0]} ${at[1]}) rotate(${turn})`}>
      <g className={`${stroke} fill-none`}>
        {ring ? (
          <>
            <circle r="40" strokeWidth="2.5" />
            <circle r="34" strokeWidth="1.2" />
            <path d="M48 -16 q8 -6 16 0 t16 0 t16 0 M48 -2 q8 -6 16 0 t16 0 t16 0 M48 12 q8 -6 16 0 t16 0 t16 0" strokeWidth="1.8" />
          </>
        ) : (
          <>
            <rect x="-76" y="-30" width="152" height="60" strokeWidth="3" />
            <rect x="-70" y="-24" width="140" height="48" strokeWidth="1.2" />
          </>
        )}
      </g>
      <text y="-2" textAnchor="middle" fontSize="22" fontWeight="700" className={`font-serif ${fill}`}>{title}</text>
      <text y="17" textAnchor="middle" fontSize="13" fontWeight="500" className={fill} style={{ fontVariantNumeric: 'tabular-nums' }}>{time}</text>
    </g>
  );
}

const Label = ({ at, children }) => (
  <text x={at[0]} y={at[1]} textAnchor="middle" fontSize="17" fontWeight="700" className="fill-ink">{children}</text>
);

/** A letter leaves the shop, is refused at the server, comes back, and is delivered once. */
export default function ReturnedMail() {
  const still = useReducedMotion();
  const layout = LAYOUTS[useOrientation(1024)];
  const { A, B, C, bend, stamps, labels } = layout;
  const svg = useRef(null);
  const letterRef = useRef(null);

  useLoop(LOOP_SECONDS, !still, (p) => {
    const { at, lean } = letterAt(p, layout);
    letterRef.current.setAttribute('transform', `translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${lean.toFixed(1)})`);
    letterRef.current.setAttribute('opacity', (1 - ease(clamp((p - 0.97) / 0.02))).toFixed(3));

    svg.current.querySelectorAll('[data-from]').forEach((part) => {
      const shown = visible(p, Number(part.dataset.from), Number(part.dataset.to));
      part.setAttribute('opacity', shown.toFixed(3));
      part.style.transform = `scale(${(1 + 0.12 * (1 - shown)).toFixed(3)})`;
    });
  });

  const rest = still ? B : A;

  return (
    <svg
      ref={svg}
      viewBox={layout.box}
      className={`block h-auto w-full ${layout.ground ? '' : 'mx-auto max-w-[420px]'}`}
      role="img"
      aria-label="A letter leaves the shop and is refused at the server. It comes back to Boomerang, waits, goes out again and is delivered once."
    >
      {layout.ground && <path d="M0 160 H1200" className="stroke-hair" strokeWidth="2" />}

      <path d={`M${A[0]} ${A[1]} L${B[0]} ${B[1]}`} className="stroke-route" strokeWidth="3" strokeDasharray="10 9" fill="none" />
      <path d={`M${B[0]} ${B[1]} Q${bend[0]} ${bend[1]} ${C[0]} ${C[1]}`} className="stroke-route" strokeWidth="3" strokeDasharray="3 9" strokeLinecap="round" fill="none" />

      <Shop at={layout.shop} />
      <Desk at={layout.desk} />
      <Server at={layout.server} still={still} />
      <Label at={labels.shop}>The shop</Label>
      <Label at={labels.desk}>Boomerang</Label>
      <Label at={labels.server}>Your server</Label>

      <Between from={0.02} to={0.97} still={still}><Stamp ring at={stamps.sent} tone="ink" title="Sent" time="00:00" turn={-4} /></Between>
      {!still && <Between from={0.31} to={0.6}><Stamp at={stamps.refused} tone="bad" title="Refused" time="00:01" turn={-6} /></Between>}
      <Between from={0.55} to={0.97} still={still}><Stamp at={stamps.kept} tone="warn" title="Kept safe" time="00:03" turn={3} /></Between>
      <Between from={0.87} to={0.97} still={still}><Stamp at={stamps.delivered} tone="ok" title="Delivered once" time="00:07" turn={-3} /></Between>

      <g ref={letterRef} transform={`translate(${rest[0]} ${rest[1]})`}>
        <g transform="translate(-23 -16)" className="fill-surface stroke-ink" strokeWidth="2.5" strokeLinejoin="miter">
          <path d="M0 0 H46 V32 H0 Z" />
          <path d="M0 0 L23 18 L46 0" fill="none" />
          <path d="M33 4 H42 V13 H33 Z" className="stroke-route fill-none" strokeWidth="1.8" />
        </g>
      </g>
    </svg>
  );
}
