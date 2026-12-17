import { INK, SLATE, RULE, TEAL } from '../theme.js';

// Only facts the author supplied. Nothing here is inferred.
const PROFILE = {
  name: 'Ashwarya Pradhan',
  college: 'Manipal University Jaipur',
  location: 'Bangalore, India',
  github: { label: 'github.com/pradhanashwarya2122', href: 'https://github.com/pradhanashwarya2122' },
  linkedin: {
    label: 'linkedin.com/in/ashwarya-pradhan-b94345451',
    href: 'https://www.linkedin.com/in/ashwarya-pradhan-b94345451/',
  },
};

const STACK = [
  ['Backend', 'Node 24, Express 5, MongoDB with Mongoose, Zod'],
  ['Frontend', 'React 19, Vite, Tailwind 4, Framer Motion'],
  ['Tests', 'Jest, Supertest, mongodb-memory-server'],
];

function Row({ label, children }) {
  return (
    <div
      className="flex flex-col gap-0.5 border-b py-3 sm:flex-row sm:items-baseline sm:gap-6"
      style={{ borderColor: RULE }}
    >
      <dt className="eyebrow m-0 sm:w-28 sm:shrink-0">{label}</dt>
      <dd className="m-0 min-w-0 break-words text-[16px]" style={{ color: INK }}>
        {children}
      </dd>
    </div>
  );
}

function Link({ href, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold underline decoration-1 underline-offset-4"
      style={{ color: TEAL }}
    >
      {children}
    </a>
  );
}

export default function AboutPage() {
  return (
    <div className="px-5 py-8 md:px-10">
      <p className="eyebrow m-0">About</p>

      <div className="mt-4 flex flex-col gap-7 sm:flex-row sm:items-start sm:gap-10">
        <img
          src="/ashwarya.webp"
          alt={`Portrait of ${PROFILE.name}`}
          width="176"
          height="176"
          className="h-44 w-44 shrink-0 rounded-full object-cover"
          style={{ objectPosition: '50% 18%', boxShadow: `0 0 0 4px #fbfcfb, 0 0 0 6px ${TEAL}` }}
        />

        <div className="min-w-0 flex-1">
          <h1 className="display m-0 text-[46px] leading-[1.05]" style={{ color: INK }}>
            {PROFILE.name}
          </h1>
          <p className="m-0 mt-2 max-w-[60ch] text-[17px] leading-[1.5]" style={{ color: SLATE }}>
            Built Boomerang as a 72 hour take-home for the Software Developer Intern role at
            Frigga Cloud Labs.
          </p>

          <dl className="m-0 mt-6 max-w-[640px]">
            <Row label="Name">{PROFILE.name}</Row>
            <Row label="College">{PROFILE.college}</Row>
            <Row label="Lives in">{PROFILE.location}</Row>
            <Row label="GitHub">
              <Link href={PROFILE.github.href}>{PROFILE.github.label}</Link>
            </Row>
            <Row label="LinkedIn">
              <Link href={PROFILE.linkedin.href}>{PROFILE.linkedin.label}</Link>
            </Row>
          </dl>
        </div>
      </div>

      <section className="mt-10 max-w-[640px]">
        <h2 className="m-0 text-[22px] font-bold" style={{ color: INK }}>
          About this project
        </h2>
        <p className="m-0 mt-2 text-[16px] leading-[1.55]" style={{ color: SLATE }}>
          Boomerang stores every webhook event, retries failed deliveries safely, and shows
          exactly what happened. It guarantees at-least-once delivery and relies on the receiver
          checking the event id, which is what keeps a retry from charging a customer twice.
        </p>

        <dl className="m-0 mt-4">
          {STACK.map(([label, value]) => (
            <Row key={label} label={label}>
              {value}
            </Row>
          ))}
        </dl>
      </section>
    </div>
  );
}
