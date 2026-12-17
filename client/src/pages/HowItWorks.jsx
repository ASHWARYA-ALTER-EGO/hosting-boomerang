import { motion, useReducedMotion } from 'framer-motion';

import Story from '../components/Story.jsx';
import { INK, SLATE, TEAL, OK, BAD, AMBER, RULE } from '../theme.js';

// Each section fills the screen below the top bar, so one idea is on screen at a time.
const SCREEN = 'flex min-h-[calc(100svh-4.5rem)] items-center px-5 py-12 md:px-10';

/**
 * The hero picture: one payment's whole journey, looping. It leaves the shop,
 * bounces off a server that is down, waits at Boomerang, tries again and
 * lands. Colour and position follow the same timeline.
 */
function HeroJourney() {
  const reduce = useReducedMotion();
  const times = '0;0.15;0.3;0.45;0.6;0.8;1';
  const loop = (attribute, values) =>
    reduce ? null : <animate attributeName={attribute} values={values} keyTimes={times} dur="9s" repeatCount="indefinite" />;
  const caption = (text, from, to) =>
    reduce ? null : (
      <text x="210" y="205" textAnchor="middle" fontSize="16" fontWeight="700" fill={INK} opacity="0">
        {text}
        <animate attributeName="opacity" values={`0;0;1;1;0;0`} keyTimes={`0;${from};${from + 0.02};${to};${to + 0.02};1`} dur="9s" repeatCount="indefinite" />
      </text>
    );

  return (
    <svg viewBox="0 0 420 240" className="block h-auto w-full" role="img" aria-label="A payment leaves the shop, fails at a server that is down, waits at Boomerang, tries again and arrives">
      <path d="M 50 110 L 370 110" stroke={RULE} strokeWidth="6" strokeLinecap="round" />
      {[['The shop', 50, INK], ['Boomerang', 210, TEAL], ['The server', 370, INK]].map(([label, x, tone]) => (
        <g key={label}>
          <circle cx={x} cy="110" r="28" fill="#fbfcfb" stroke={tone} strokeWidth="3.5" />
          <text x={x} y="162" textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>
            {label}
          </text>
        </g>
      ))}
      <circle cy="110" r="12" cx={reduce ? 370 : 50} fill={reduce ? OK : AMBER}>
        {loop('cx', '50;210;370;210;210;370;370')}
        {loop('fill', `${AMBER};${AMBER};${BAD};${AMBER};${AMBER};${OK};${OK}`)}
      </circle>
      {caption('Sent', 0, 0.28)}
      {caption('Server is down', 0.3, 0.43)}
      {caption('Boomerang keeps it and waits', 0.45, 0.58)}
      {caption('Delivered', 0.8, 0.98)}
    </svg>
  );
}

/** Three small loops, one per promise. They replay on hover. */
function KeepCopy() {
  return (
    <svg viewBox="0 0 220 90" className="loop block h-auto w-full" aria-hidden="true">
      <rect x="150" y="22" width="50" height="46" rx="8" fill="#e6f2f1" stroke={TEAL} strokeWidth="2.5" />
      <text x="175" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill={TEAL}>1 copy</text>
      <circle className="send-a" cx="20" cy="30" r="9" fill={AMBER} />
      <circle className="send-b" cx="20" cy="60" r="9" fill={AMBER} />
    </svg>
  );
}

function RetryBars() {
  return (
    <svg viewBox="0 0 220 90" className="loop block h-auto w-full" aria-hidden="true">
      {[['try 1', 30], ['try 2', 60], ['try 3', 110], ['try 4', 170]].map(([label, width], i) => (
        <g key={label}>
          <text x="0" y={17 + i * 22} fontSize="12" fill={SLATE}>{label}</text>
          <rect className="bar" style={{ animationDelay: `${i * 0.35}s`, width }} x="40" y={7 + i * 22} height="13" rx="4" fill={AMBER} />
        </g>
      ))}
    </svg>
  );
}

function SameId() {
  return (
    <svg viewBox="0 0 220 90" className="loop block h-auto w-full" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <g key={i} className="ticket" style={{ animationDelay: `${i * 0.5}s` }}>
          <rect x={10 + i * 70} y="20" width="62" height="46" rx="8" fill="#fbfcfb" stroke={INK} strokeWidth="2" />
          <text x={41 + i * 70} y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill={INK}>order-</text>
          <text x={41 + i * 70} y="55" textAnchor="middle" fontSize="11" fontWeight="700" fill={INK}>1001</text>
        </g>
      ))}
    </svg>
  );
}

const PROMISES = [
  [KeepCopy, 'It keeps a copy', 'Every event is stored once, even if your system sends it twice. Nothing is lost while the receiver is down.'],
  [RetryBars, 'It tries again', 'A failed delivery is retried, waiting longer each time, up to 5 tries. A final "no" from the receiver is not retried.'],
  [SameId, 'It sends the same ID every time', 'Every try carries the same event ID, so a receiver that remembers IDs can tell a repeat from a new payment.'],
];

export default function HowItWorks({ onNavigate }) {
  return (
    <div>
      <section className={`hero ${SCREEN}`}>
        <div className="mx-auto grid w-full max-w-[1100px] items-center gap-10 md:grid-cols-[1.1fr_1fr]">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }}>
            <p className="m-0 text-[14px] font-bold uppercase tracking-[0.14em]" style={{ color: TEAL }}>Webhook delivery</p>
            <h1 className="display m-0 mt-3 text-[46px] md:text-[72px]">
              Failed events come back.
              <br />
              <span style={{ color: TEAL }}>Duplicates don&rsquo;t.</span>
            </h1>
            <p className="m-0 mt-5 max-w-[46ch] text-[19px] leading-[1.55]" style={{ color: SLATE }}>
              When one system tells another that something happened, the message can get lost. Boomerang makes sure it still arrives, and that the customer is charged only once.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => onNavigate('relay')} className="lift min-h-12 rounded-[8px] px-7 text-[16px] font-bold" style={{ background: TEAL, color: '#fff' }}>
                Try the relay
              </button>
              <a href="#/how" onClick={(e) => { e.preventDefault(); document.getElementById('problem')?.scrollIntoView({ behavior: 'smooth' }); }} className="lift inline-flex min-h-12 items-center rounded-[8px] border px-7 text-[16px] font-bold" style={{ borderColor: INK, color: INK }}>
                See the problem
              </a>
            </div>
          </motion.div>
          <div className="rounded-[14px] border p-5" style={{ borderColor: RULE, background: '#fbfcfb' }}>
            <HeroJourney />
          </div>
        </div>
      </section>

      <section id="problem" className={SCREEN}>
        <div className="mx-auto w-full max-w-[1100px]">
          <h2 className="display m-0 max-w-[20ch] text-[34px] md:text-[48px]">What goes wrong, in 30 seconds</h2>
          <p className="m-0 mt-4 max-w-[60ch] text-[17px] leading-[1.6]" style={{ color: SLATE }}>
            A shop takes a payment and tells your server by sending it a message, called a webhook. Networks are unreliable, so two things happen all the time. Pick one and step through it.
          </p>
          <div className="mt-6">
            <Story />
          </div>
        </div>
      </section>

      <section className={SCREEN}>
        <div className="mx-auto w-full max-w-[1100px]">
          <h2 className="display m-0 max-w-[20ch] text-[34px] md:text-[48px]">What Boomerang does about it</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {PROMISES.map(([Picture, title, text]) => (
              <div key={title} className="lift rounded-[12px] border p-5" style={{ borderColor: RULE, background: '#fbfcfb' }}>
                <Picture />
                <h3 className="m-0 mt-4 text-[20px] font-bold">{title}</h3>
                <p className="m-0 mt-2 text-[15.5px] leading-[1.55]" style={{ color: SLATE }}>{text}</p>
              </div>
            ))}
          </div>
          <p className="m-0 mt-8 max-w-[66ch] rounded-[10px] p-5 text-[16px] leading-[1.55]" style={{ background: '#e6f2f1' }}>
            <strong>One honest limit.</strong> Boomerang guarantees the message arrives at least once. It cannot promise exactly once, because when a reply is lost nobody can tell whether the work was done. Stopping the second charge is the receiver&rsquo;s job, by checking the ID. Boomerang makes that possible.
          </p>
        </div>
      </section>

      <section className={`${SCREEN} hero`}>
        <div className="mx-auto w-full max-w-[1100px] text-center">
          <h2 className="display m-0 mx-auto max-w-[16ch] text-[40px] md:text-[64px]">
            Now break it <span style={{ color: TEAL }}>yourself.</span>
          </h2>
          <p className="m-0 mx-auto mt-4 max-w-[48ch] text-[18px] leading-[1.55]" style={{ color: SLATE }}>
            Send payments, switch the receiver off, cut the power, or point it at your own server. Every request is real.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button onClick={() => onNavigate('relay')} className="lift min-h-14 rounded-[10px] px-9 text-[18px] font-bold" style={{ background: TEAL, color: '#fff' }}>
              Open the relay
            </button>
            <button onClick={() => onNavigate('proof')} className="lift min-h-14 rounded-[10px] border px-9 text-[18px] font-bold" style={{ borderColor: INK, color: INK }}>
              Run the proof
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
