import { motion } from 'framer-motion';

import Story from '../components/Story.jsx';
import { INK, SLATE } from '../theme.js';

const PROMISES = [
  ['It keeps a copy', 'Every event is stored once, even if your system sends it twice. Nothing is lost while the receiver is down.'],
  ['It tries again', 'When a delivery fails, Boomerang waits and tries again, a little longer each time, up to 5 tries. A final "no" from the receiver is not retried.'],
  ['It sends the same ID every time', 'Each try carries the same event ID. A receiver that remembers IDs can tell a repeat from a new payment.'],
];

/** The hero loop: a packet leaves, fails, and comes back, forever. */
function HeroLoop() {
  return (
    <svg viewBox="0 0 420 220" className="block h-auto w-full" role="img" aria-label="A packet leaves, fails, and boomerangs back to try again">
      <path id="loop" d="M 40 110 C 140 10, 300 10, 380 110 C 300 200, 140 200, 40 110" fill="none" stroke="#d8dad5" strokeWidth="3" strokeDasharray="4 8" />
      <circle cx="40" cy="110" r="22" fill="#fbfcfb" stroke="#182a36" strokeWidth="3" />
      <circle cx="380" cy="110" r="22" fill="#fbfcfb" stroke="#187a45" strokeWidth="3" />
      <text x="40" y="150" textAnchor="middle" fontSize="14" fontWeight="700" fill="#182a36">Sent</text>
      <text x="380" y="150" textAnchor="middle" fontSize="14" fontWeight="700" fill="#182a36">Delivered</text>
      <circle r="10" fill="#b7791f">
        <animateMotion dur="4s" repeatCount="indefinite" rotate="auto">
          <mpath href="#loop" />
        </animateMotion>
      </circle>
    </svg>
  );
}

export default function HowItWorks({ onNavigate }) {
  return (
    <div>
      <section className="hero px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto grid max-w-[1100px] items-center gap-10 md:grid-cols-[1.15fr_1fr]">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }}>
            <p className="m-0 text-[14px] font-bold uppercase tracking-[0.14em]" style={{ color: '#087f78' }}>Webhook delivery</p>
            <h1 className="display m-0 mt-3 text-[44px] md:text-[68px]">
              Failed events come back.
              <br />
              <span style={{ color: '#087f78' }}>Duplicates don&rsquo;t.</span>
            </h1>
            <p className="m-0 mt-5 max-w-[48ch] text-[18px] leading-[1.55]" style={{ color: '#56636c' }}>
              When one system tells another that something happened, the message can get lost. Boomerang makes sure it still arrives, and that the customer is only charged once.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => onNavigate('relay')} className="lift min-h-12 rounded-[8px] px-6 text-[16px] font-bold" style={{ background: '#087f78', color: '#ffffff' }}>
                Try the relay
              </button>
              <button onClick={() => onNavigate('proof')} className="lift min-h-12 rounded-[8px] border px-6 text-[16px] font-bold" style={{ borderColor: '#d8dad5', color: '#182a36' }}>
                Run the proof
              </button>
            </div>
          </motion.div>
          <HeroLoop />
        </div>
      </section>

      <section className="px-5 py-12 md:px-10">
        <div className="mx-auto max-w-[1100px]">
          <h2 className="display m-0 max-w-[22ch] text-[32px] md:text-[44px]">What goes wrong, in 30 seconds</h2>
          <p className="m-0 mt-4 max-w-[62ch] text-[17px] leading-[1.6]" style={{ color: SLATE }}>
            A shop takes a payment and tells your server by sending it a message, called a webhook. Networks are unreliable, so two things happen all the time. Pick one below and step through it.
          </p>
          <div className="mt-6">
            <Story />
          </div>
        </div>
      </section>

      <section className="px-5 pb-12 md:px-10">
        <div className="mx-auto max-w-[1100px]">
          <h2 className="display m-0 text-[32px] md:text-[44px]">What Boomerang does about it</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {PROMISES.map(([title, text]) => (
              <div key={title} className="border-t-2 pt-4" style={{ borderColor: INK }}>
                <h3 className="m-0 text-[19px] font-bold">{title}</h3>
                <p className="m-0 mt-2 text-[15.5px] leading-[1.55]" style={{ color: SLATE }}>{text}</p>
              </div>
            ))}
          </div>

          <p className="m-0 mt-8 max-w-[64ch] rounded-[8px] p-5 text-[16px] leading-[1.55]" style={{ background: '#e6f2f1' }}>
            <strong>One honest limit.</strong> Boomerang guarantees the message arrives at least once. It cannot promise exactly once, because when a reply is lost nobody can tell whether the work was done. Stopping the second charge is the receiver&rsquo;s job, by checking the ID. Boomerang just makes that possible.
          </p>

          <div className="mt-8">
            <button onClick={() => onNavigate('relay')} className="lift min-h-12 rounded-[8px] px-7 text-[16px] font-bold" style={{ background: INK, color: '#fbfcfb' }}>
              Now break it yourself
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
