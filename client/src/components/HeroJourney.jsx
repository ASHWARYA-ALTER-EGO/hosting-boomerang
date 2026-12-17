import { useReducedMotion } from 'framer-motion';

import { PATHS } from './iconPaths.js';

const INK = '#14262f';
const TEAL = '#087f78';
const AMBER = '#b7791f';
const BAD = '#c62828';
const OK = '#187a45';

const SECONDS = 10;
const TIMES = '0;0.15;0.3;0.45;0.6;0.8;1';

function Node({ x, label, icon, tone }) {
  return (
    <g>
      <circle cx={x} cy="120" r="34" fill="#fff" stroke={tone} strokeWidth="3.5" />
      <svg x={x - 14} y="106" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={tone} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={PATHS[icon]} />
      </svg>
      <text x={x} y="178" textAnchor="middle" fontSize="16" fontWeight="700" fill={INK}>
        {label}
      </text>
    </g>
  );
}

// A message that shows between two moments of the loop.
function Message({ text, from, to, color, y = 44, size = 17 }) {
  return (
    <text x="210" y={y} textAnchor="middle" fontSize={size} fontWeight="800" fill={color} opacity="0">
      {text}
      <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes={`0;${from};${from + 0.02};${to};${to + 0.02};1`} dur={`${SECONDS}s`} repeatCount="indefinite" />
    </text>
  );
}

/** One payment's whole journey, looping: */
export default function HeroJourney() {
  const still = useReducedMotion();
  const animate = (attribute, values) =>
    still ? null : <animate attributeName={attribute} values={values} keyTimes={TIMES} dur={`${SECONDS}s`} repeatCount="indefinite" />;

  return (
    <svg viewBox="0 0 420 250" className="block h-auto w-full" role="img" aria-label="A payment leaves the shop, fails at a server that is down, waits at Boomerang, tries again and arrives">
      <path d="M 60 120 L 360 120" stroke="#dfe6e3" strokeWidth="7" strokeLinecap="round" />
      <Node x={60} label="The shop" icon="store" tone={INK} />
      <Node x={210} label="Boomerang" icon="repeat" tone={TEAL} />
      <Node x={360} label="Your server" icon="server" tone={INK} />

      <circle cy="120" r="12" cx={still ? 360 : 60} fill={still ? OK : AMBER}>
        {animate('cx', '60;210;360;210;210;360;360')}
        {animate('fill', `${AMBER};${AMBER};${BAD};${AMBER};${AMBER};${OK};${OK}`)}
      </circle>

      {!still && (
        <>
          <Message text="Payment sent" from={0.0} to={0.27} color={INK} />
          <Message text="Server is down" from={0.3} to={0.42} color={BAD} />
          <Message text="Kept safe. Retrying in 2s" from={0.45} to={0.78} color={AMBER} />
          <Message text="Delivered. Charged once." from={0.8} to={0.98} color={OK} />
        </>
      )}
      <text x="210" y="226" textAnchor="middle" fontSize="13" fill="#56636c">
        One payment, one outage, no lost order
      </text>
    </svg>
  );
}
