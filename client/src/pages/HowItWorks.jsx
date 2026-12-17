import { motion } from 'framer-motion';

import Story from '../components/Story.jsx';
import HeroJourney from '../components/HeroJourney.jsx';
import Icon from '../components/Icons.jsx';

const INK = '#14262f';
const SLATE = '#56636c';
const TEAL = '#087f78';

const PROMISES = [
  ['loop-copy', 'It keeps a copy', 'Every event is stored once, even if your system sends it twice. Nothing is lost while the receiver is down.'],
  ['loop-bars', 'It tries again', 'A failed delivery is retried, waiting longer each time, up to 5 tries. A final "no" from the receiver is not retried.'],
  ['loop-ids', 'It sends the same ID every time', 'Every try carries the same event ID, so a receiver that remembers IDs can tell a repeat from a new payment.'],
];

const USE_CASES = [
  ['card', 'Payments', 'Your server restarts during a sale. Paid orders never get created.', 'Every payment event is held and delivered when you are back. No lost orders.'],
  ['repeat', 'Double charges', 'A reply is lost, the sender retries, and the customer is charged twice.', 'The same event ID travels with every try, so a receiver that checks it charges once. Fewer refunds and support tickets.'],
  ['cart', 'Orders and stock', 'The shop tells the warehouse system twice, and two parcels ship.', 'Duplicates are stored once, so the warehouse sees each order once.'],
  ['mail', 'Emails and alerts', 'A welcome email goes out three times because the sender timed out.', 'A repeat with the same ID is recognised, so people get one email.'],
];

const FEATURES = [
  ['layers', 'Durable storage', 'An event is saved before Boomerang answers, so a restart loses nothing.'],
  ['repeat', 'Retries with backoff', 'Waits longer between tries, with random jitter, up to 5 tries.'],
  ['shield', 'Duplicate protection', 'One stored copy per event ID, enforced by a unique index.'],
  ['check', 'Signed deliveries', 'Every delivery carries an HMAC signature your server can verify.'],
  ['x', 'Cancel and replay', 'Stop an event mid-retry, or bring a failed one back.'],
  ['link', 'Your own destination', 'Deliver to any public URL. Private addresses are blocked.'],
  ['eye', 'Full delivery history', 'Every try is recorded with the answer, the time and the headers.'],
  ['clock', 'Limits built in', 'Rate limits, body size limits and automatic clean-up after 24 hours.'],
];

function Loop({ kind }) {
  return (
    <svg viewBox="0 0 220 90" className="loop block h-auto w-full" aria-hidden="true">
      {kind === 'loop-copy' && (
        <>
          <rect x="150" y="22" width="50" height="46" rx="8" fill="#e3f1ef" stroke={TEAL} strokeWidth="2.5" />
          <text x="175" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill={TEAL}>1 copy</text>
          <circle className="send-a" cx="20" cy="30" r="9" fill="#b7791f" />
          <circle className="send-b" cx="20" cy="60" r="9" fill="#b7791f" />
        </>
      )}
      {kind === 'loop-bars' &&
        [['try 1', 30], ['try 2', 60], ['try 3', 110], ['try 4', 170]].map(([label, width], i) => (
          <g key={label}>
            <text x="0" y={17 + i * 22} fontSize="12" fill={SLATE}>{label}</text>
            <rect className="bar" style={{ animationDelay: `${i * 0.35}s`, width }} x="40" y={7 + i * 22} height="13" rx="4" fill="#b7791f" />
          </g>
        ))}
      {kind === 'loop-ids' &&
        [0, 1, 2].map((i) => (
          <g key={i} className="ticket" style={{ animationDelay: `${i * 0.5}s` }}>
            <rect x={10 + i * 70} y="20" width="62" height="46" rx="8" fill="#fff" stroke={INK} strokeWidth="2" />
            <text x={41 + i * 70} y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill={INK}>order-</text>
            <text x={41 + i * 70} y="55" textAnchor="middle" fontSize="11" fontWeight="700" fill={INK}>1001</text>
          </g>
        ))}
    </svg>
  );
}

const Section = ({ id, tint, children }) => (
  <section id={id} className={`px-5 py-12 md:px-8 md:py-16 ${tint ? 'glow' : ''}`}>
    <div className="mx-auto max-w-[1100px]">{children}</div>
  </section>
);

const Heading = ({ eyebrow, children }) => (
  <>
    <p className="eyebrow m-0">{eyebrow}</p>
    <h2 className="display m-0 mt-2 max-w-[24ch] text-[32px] md:text-[44px]">{children}</h2>
  </>
);

export default function HowItWorks({ onNavigate }) {
  const toProblem = (e) => {
    e.preventDefault();
    document.getElementById('problem')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div>
      <Section tint>
        <div className="grid items-center gap-10 md:grid-cols-[1.05fr_1fr]">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <p className="eyebrow m-0">Reliable webhook delivery</p>
            <h1 className="display m-0 mt-3 text-[44px] md:text-[68px]">
              Failed events come back.
              <br />
              <span style={{ color: TEAL }}>Duplicates don&rsquo;t.</span>
            </h1>
            <p className="m-0 mt-5 max-w-[46ch] text-[19px] leading-[1.55]" style={{ color: SLATE }}>
              When one system tells another that something happened, the message can get lost. Boomerang makes sure it still arrives, and that your customer is charged only once.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => onNavigate('relay')} className="lift flex min-h-12 items-center gap-2 rounded-xl px-6 text-[16px] font-bold text-white" style={{ background: TEAL }}>
                Try the live relay <Icon name="arrow" size={18} />
              </button>
              <a href="#problem" onClick={toProblem} className="lift inline-flex min-h-12 items-center rounded-xl border px-6 text-[16px] font-bold" style={{ borderColor: INK }}>
                See the problem
              </a>
            </div>
          </motion.div>
          <div className="card p-5">
            <HeroJourney />
          </div>
        </div>
      </Section>

      <Section id="problem">
        <Heading eyebrow="The problem">What goes wrong, in 30 seconds</Heading>
        <p className="m-0 mt-3 max-w-[60ch] text-[17px] leading-[1.6]" style={{ color: SLATE }}>
          A shop takes a payment and tells your server by sending it a message, called a webhook. Networks are unreliable, so two things happen all the time. Pick one and step through it.
        </p>
        <div className="mt-6">
          <Story />
        </div>
      </Section>

      <Section>
        <Heading eyebrow="What it fixes">Where this hurts a real business</Heading>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {USE_CASES.map(([icon, title, problem, outcome]) => (
            <div key={title} className="card lift p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: '#e3f1ef', color: TEAL }}>
                  <Icon name={icon} />
                </span>
                <h3 className="m-0 text-[19px] font-bold">{title}</h3>
              </div>
              <p className="m-0 mt-3 text-[15.5px] leading-[1.5]"><strong style={{ color: '#c62828' }}>Without it:</strong> {problem}</p>
              <p className="m-0 mt-2 text-[15.5px] leading-[1.5]"><strong style={{ color: '#187a45' }}>With Boomerang:</strong> {outcome}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section tint>
        <Heading eyebrow="How it fixes it">Three promises</Heading>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PROMISES.map(([kind, title, text]) => (
            <div key={title} className="card lift p-5">
              <Loop kind={kind} />
              <h3 className="m-0 mt-3 text-[19px] font-bold">{title}</h3>
              <p className="m-0 mt-2 text-[15px] leading-[1.55]" style={{ color: SLATE }}>{text}</p>
            </div>
          ))}
        </div>
        <p className="m-0 mt-6 max-w-[70ch] rounded-xl p-4 text-[15.5px] leading-[1.55]" style={{ background: '#e3f1ef' }}>
          <strong>One honest limit.</strong> Boomerang guarantees a message arrives at least once, not exactly once. When a reply is lost nobody can know whether the work was done, so stopping the second charge is the receiver&rsquo;s job, by checking the ID. Boomerang makes that possible.
        </p>
      </Section>

      <Section>
        <Heading eyebrow="What is inside">Everything a webhook platform needs</Heading>
        <div className="mt-8 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {FEATURES.map(([icon, title, text]) => (
            <div key={title} className="card p-4">
              <span style={{ color: TEAL }}><Icon name={icon} size={22} /></span>
              <h3 className="m-0 mt-2 text-[16px] font-bold">{title}</h3>
              <p className="m-0 mt-1 text-[14px] leading-[1.5]" style={{ color: SLATE }}>{text}</p>
            </div>
          ))}
        </div>

        <div className="card mt-8 flex flex-wrap items-center justify-between gap-5 p-6 md:p-8">
          <div>
            <h2 className="display m-0 text-[28px] md:text-[36px]">Now break it yourself.</h2>
            <p className="m-0 mt-2 max-w-[48ch] text-[16px]" style={{ color: SLATE }}>
              Send payments, switch the receiver off, cut the power, or point it at your own server. Every request is real.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => onNavigate('relay')} className="lift min-h-12 rounded-xl px-7 text-[16px] font-bold text-white" style={{ background: TEAL }}>Open the relay</button>
            <button onClick={() => onNavigate('proof')} className="lift min-h-12 rounded-xl border px-7 text-[16px] font-bold" style={{ borderColor: INK }}>Run the proof</button>
          </div>
        </div>
      </Section>
    </div>
  );
}
