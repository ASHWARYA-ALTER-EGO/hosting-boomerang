import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

// Each story is a list of frames. A frame says where the payment packet is,
// what to tell the viewer, and how many rupees have been taken so far.
const STORIES = {
  down: {
    label: 'The server is down',
    frames: [
      { at: 'shop', say: 'A customer pays ₹500. The shop sends the event to Boomerang.', charged: 0 },
      { at: 'boomerang', say: 'Boomerang keeps a copy, then passes it on to the server.', charged: 0 },
      { at: 'server', fail: true, say: 'The server is switched off. The message bounces.', charged: 0 },
      { at: 'boomerang', say: 'Boomerang still has its copy. It waits, then tries again, waiting longer each time.', charged: 0 },
      { at: 'server', ok: true, say: 'The server is back. This try works. ₹500 taken, once.', charged: 500 },
    ],
  },
  lost: {
    label: 'The reply gets lost',
    frames: [
      { at: 'shop', say: 'A customer pays ₹500. The shop sends it through Boomerang.', charged: 0 },
      { at: 'server', ok: true, say: 'The server takes the payment. ₹500 charged.', charged: 500 },
      { at: 'back', fail: true, say: 'It sends back "done", but the network drops the reply.', charged: 500 },
      { at: 'boomerang', say: 'Boomerang hears nothing. It cannot tell "failed" from "worked". It must try again.', charged: 500 },
      { at: 'server', ok: true, say: 'The same payment arrives a second time.', charged: 500 },
    ],
  },
};

const FRAME_MS = 2800;
const HOLD_MS = 4200;

const SPOTS = { shop: 70, boomerang: 280, server: 490, back: 380 };

function Stop({ x, label, tone }) {
  return (
    <g>
      <circle cx={x} cy="110" r="30" fill="#fbfcfb" stroke={tone} strokeWidth="3" />
      <text x={x} y="170" textAnchor="middle" fontSize="15" fontWeight="700" fill="#182a36">
        {label}
      </text>
    </g>
  );
}

/** The problem, played out. */
export default function Story() {
  const [name, setName] = useState('down');
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [cycle, setCycle] = useState(true);
  const [checksId, setChecksId] = useState(false);

  const story = STORIES[name];
  const frame = story.frames[step];
  const last = step === story.frames.length - 1;

  // Plays on its own and starts over. The "lost" story ends twice: first the
  // server has no ID check, then it does, so both outcomes are seen.
  useEffect(() => {
    if (!playing) return undefined;

    let delay = FRAME_MS;
    let next = () => setStep((n) => n + 1);
    if (last && name === 'lost' && !checksId) {
      delay = HOLD_MS;
      next = () => setChecksId(true);
    } else if (last) {
      delay = HOLD_MS;
      next = () => {
        setChecksId(false);
        if (cycle) setName((current) => (current === 'lost' ? 'down' : 'lost'));
        setStep(0);
      };
    }

    const timer = setTimeout(next, delay);
    return () => clearTimeout(timer);
  }, [playing, last, step, name, checksId, cycle]);

  function choose(next) {
    setName(next);
    setStep(0);
    setChecksId(false);
    setCycle(false);
    setPlaying(true);
  }

  // The second arrival in the "lost" story is where the receiver's choice matters.
  const secondArrival = name === 'lost' && last;
  const charged = secondArrival && !checksId ? 1000 : frame.charged;
  const sentence = secondArrival
    ? checksId
      ? 'The server sees the same ID again and ignores it. ₹500 taken, once.'
      : 'The server has no ID check, so it takes the money again. ₹1,000 taken for one purchase.'
    : frame.say;
  const bad = charged > 500;
  const x = SPOTS[frame.at];
  const packetColor = frame.fail ? '#c62828' : frame.ok ? '#187a45' : '#b7791f';

  return (
    <div className="stage p-5 md:p-7">
      <div className="flex flex-wrap gap-2" role="tablist">
        {Object.entries(STORIES).map(([id, item]) => (
          <button
            key={id}
            role="tab"
            aria-selected={name === id}
            onClick={() => choose(id)}
            className="min-h-11 border px-4 text-[14.5px] font-bold"
            style={{ borderColor: name === id ? '#087f78' : '#d8dad5', background: name === id ? '#087f78' : 'transparent', color: name === id ? '#ffffff' : '#182a36' }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <svg viewBox="0 0 560 210" className="mx-auto mt-5 block h-auto w-full max-w-[640px]" role="img" aria-label="Animated story of a payment travelling to a server">
        <path d="M 100 110 L 250 110" stroke="#087f78" strokeWidth="5" strokeLinecap="round" />
        <path d="M 310 110 L 460 110" stroke={frame.fail && frame.at !== 'back' ? '#c62828' : '#087f78'} strokeWidth="5" strokeLinecap="round" strokeDasharray={frame.fail ? '8 8' : undefined} />
        <Stop x={70} label="The shop" tone="#182a36" />
        <Stop x={280} label="Boomerang" tone="#087f78" />
        <Stop x={490} label="The server" tone={frame.fail && frame.at === 'server' ? '#c62828' : '#182a36'} />
        <motion.circle cy="110" r="13" fill={packetColor} animate={{ cx: x, fill: packetColor }} transition={{ duration: 1.2, ease: [0.45, 0, 0.15, 1] }} />
        <text x="280" y="40" textAnchor="middle" fontSize="15" fill="#56636c">
          {frame.at === 'back' ? 'the reply never arrives' : ' '}
        </text>
      </svg>

      <p key={sentence} role="status" className="rise m-0 mt-3 min-h-[3.2rem] max-w-[56ch] text-[18px] leading-snug">
        {sentence}
      </p>

      <div className="mt-1 flex items-center gap-1.5" aria-hidden="true">
        {story.frames.map((_, i) => (
          <span key={i} className="h-1.5 w-8 transition-colors duration-300" style={{ background: i <= step ? '#087f78' : '#d8dad5' }} />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 text-[13px] font-bold uppercase tracking-wider" style={{ color: '#56636c' }}>Money taken</p>
          <p className="figure m-0 text-[40px] font-bold leading-none" style={{ color: bad ? '#c62828' : '#187a45' }}>
            ₹{charged.toLocaleString('en-IN')}
          </p>
        </div>

        {name === 'lost' && (
          <label htmlFor="story-checks-id" className="flex max-w-[26ch] cursor-pointer items-start gap-3 text-[14px]">
            <input id="story-checks-id" type="checkbox" checked={checksId} onChange={() => setChecksId((v) => !v)} className="mt-1 h-5 w-5" />
            <span>The server checks the ID of every payment</span>
          </label>
        )}

        <div className="flex gap-2">
          <button onClick={() => setPlaying((v) => !v)} className="min-h-11 border px-4 font-semibold" style={{ borderColor: '#d8dad5' }}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <button onClick={() => { setPlaying(false); setStep((n) => Math.max(0, n - 1)); }} disabled={step === 0} className="min-h-11 border px-4 font-semibold disabled:opacity-30" style={{ borderColor: '#d8dad5' }}>
            Back
          </button>
          <button
            onClick={() => { setPlaying(false); setStep((n) => (last ? 0 : n + 1)); }}
            className="min-h-11 px-5 font-bold"
            style={{ background: '#087f78', color: '#ffffff' }}
          >
            {last ? 'Start over' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
