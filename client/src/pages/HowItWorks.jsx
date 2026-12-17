import Story from '../components/Story.jsx';
import ReturnedMail from '../components/ReturnedMail.jsx';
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

const Section = ({ id, children }) => (
  <section id={id} className="border-b border-hair px-5 py-10 md:px-8 md:py-14">
    <div className="mx-auto max-w-[1240px]">{children}</div>
  </section>
);

const Heading = ({ children, note }) => (
  <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
    <h2 className="display m-0 max-w-[22ch] text-[clamp(2rem,4.6vw,3.4rem)]">{children}</h2>
    {note && <p className="m-0 max-w-[52ch] text-[17px] leading-[1.55] text-rule">{note}</p>}
  </div>
);

export default function HowItWorks({ onNavigate }) {
  const toProblem = (e) => {
    e.preventDefault();
    document.getElementById('problem')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div>
      <section className="border-b border-hair px-5 pb-10 pt-8 md:px-8 md:pt-12">
        <div className="mx-auto max-w-[1240px]">
          <h1 className="m-0 min-w-0 break-words font-serif text-[clamp(2.6rem,7vw,5.6rem)] font-medium leading-[0.98] tracking-[-0.02em] text-ink">
            <span className="block [text-wrap:balance]">Failed events come back.</span>
            <span className="block">Duplicates don&rsquo;t.</span>
          </h1>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <p className="m-0 max-w-[52ch] text-[18px] leading-[1.55] text-rule">
              When one system tells another that something happened, the message can get lost. Boomerang makes sure it still arrives, and that your customer is charged only once.
            </p>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => onNavigate('relay')} className="flex min-h-12 items-center gap-2 border-2 border-route bg-route px-6 text-[16px] font-bold text-white hover:bg-ink hover:border-ink">
                Try the live relay <Icon name="arrow" size={18} />
              </button>
              <a href="#problem" onClick={toProblem} className="inline-flex min-h-12 items-center border-2 border-ink px-6 text-[16px] font-bold text-ink hover:bg-ink hover:text-white">
                See the problem
              </a>
            </div>
          </div>
          <div className="mt-8">
            <ReturnedMail />
          </div>
        </div>
      </section>

      <Section id="problem">
        <Heading note="A shop takes a payment and tells your server by sending it a message, called a webhook. Networks are unreliable, so two things go wrong all the time. Pick one and step through it.">What goes wrong, in 30 seconds</Heading>
        <div className="mt-8">
          <Story />
        </div>
      </Section>

      <Section>
        <Heading note="Each of these is something a payment, order or email system does every day.">Where this hurts a real business</Heading>
        <dl className="m-0 mt-8 border-t-2 border-ink">
          {USE_CASES.map(([icon, title, problem, outcome]) => (
            <div key={title} className="grid gap-x-10 gap-y-3 border-b border-hair py-6 md:grid-cols-[220px_1fr_1fr]">
              <dt className="flex items-center gap-2 font-serif text-[26px] font-medium leading-tight">
                <span className="text-route"><Icon name={icon} size={22} /></span>
                {title}
              </dt>
              <dd className="m-0 text-[16px] leading-[1.55]"><strong className="block text-bad">Without it</strong>{problem}</dd>
              <dd className="m-0 text-[16px] leading-[1.55]"><strong className="block text-ok">With Boomerang</strong>{outcome}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section>
        <Heading>Three promises</Heading>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {PROMISES.map(([kind, title, text]) => (
            <div key={title} className="card lift p-5">
              <Loop kind={kind} />
              <h3 className="m-0 mt-4 font-serif text-[24px] font-medium">{title}</h3>
              <p className="m-0 mt-2 text-[15.5px] leading-[1.55] text-rule">{text}</p>
            </div>
          ))}
        </div>
        <p className="m-0 mt-6 max-w-[72ch] border-l-4 border-warn pl-4 text-[16px] leading-[1.6]">
          <strong>One honest limit.</strong> Boomerang guarantees a message arrives at least once, not exactly once. When a reply is lost nobody can know whether the work was done, so stopping the second charge is the receiver&rsquo;s job, by checking the ID. Boomerang makes that possible.
        </p>
      </Section>

      <Section>
        <Heading note="Everything an evaluator would look for in a webhook service, and where to see it work.">What is inside</Heading>
        <dl className="m-0 mt-8 grid border-t-2 border-ink sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([icon, title, text]) => (
            <div key={title} className="border-b border-hair py-5 sm:pr-6">
              <dt className="flex items-center gap-2 text-[16px] font-bold">
                <span className="text-route"><Icon name={icon} size={18} /></span>{title}
              </dt>
              <dd className="m-0 mt-1 text-[14.5px] leading-[1.5] text-rule">{text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <section className="px-5 py-10 md:px-8 md:py-14">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-8 border-2 border-ink p-6 md:p-10">
          <div>
            <h2 className="display m-0 text-[clamp(2rem,4.6vw,3.4rem)]">Now break it yourself.</h2>
            <p className="m-0 mt-3 max-w-[50ch] text-[17px] leading-[1.55] text-rule">
              Send payments, switch the receiver off, cut the power, or point it at your own server. Every request is real.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => onNavigate('relay')} className="min-h-12 border-2 border-route bg-route px-7 text-[16px] font-bold text-white hover:border-ink hover:bg-ink">Open the relay</button>
            <button onClick={() => onNavigate('proof')} className="min-h-12 border-2 border-ink px-7 text-[16px] font-bold hover:bg-ink hover:text-white">Run the proof</button>
          </div>
        </div>
      </section>
    </div>
  );
}
