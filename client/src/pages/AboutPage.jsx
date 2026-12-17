import Icon from '../components/Icons.jsx';
import { REPO_URL, DOCS_URL } from '../links.js';

const TEAL = '#087f78';
const SLATE = '#56636c';

const PROFILE = {
  name: 'Ashwarya Pradhan',
  college: 'Manipal University Jaipur',
  location: 'Bangalore, India',
  github: ['github.com/pradhanashwarya2122', 'https://github.com/pradhanashwarya2122'],
  linkedin: ['linkedin.com/in/ashwarya-pradhan-b94345451', 'https://www.linkedin.com/in/ashwarya-pradhan-b94345451/'],
};

const DOCS = [
  ['README', 'README.md', 'What it is, how to run it, screenshots'],
  ['Decisions', 'docs/DECISIONS.md', 'Every design choice and what was rejected'],
  ['Test report', 'docs/TEST_REPORT.md', 'Real test output and known gaps'],
  ['Bugs found', 'docs/BUGS.md', 'Real bugs and what each one taught'],
  ['Demo guide', 'docs/DEMO.md', 'A walkthrough for evaluators'],
  ['AI usage log', 'docs/CODE0_LOG.md', 'How AI tools were used'],
];

const STACK = [
  ['Backend', 'Node, Express, MongoDB with Mongoose, Zod'],
  ['Frontend', 'React, Vite, Tailwind, Framer Motion'],
  ['Tests', 'Jest, Supertest, mongodb-memory-server'],
];

const Row = ({ label, children }) => (
  <div className="flex flex-col gap-0.5 border-b py-3 sm:flex-row sm:items-baseline sm:gap-6" style={{ borderColor: '#dfe6e3' }}>
    <dt className="eyebrow m-0 sm:w-28 sm:shrink-0">{label}</dt>
    <dd className="m-0 min-w-0 break-words text-[16px]">{children}</dd>
  </div>
);

const External = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4" style={{ color: TEAL }}>
    {children}
  </a>
);

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[1000px] px-5 py-8 md:px-8">
      <div className="flex flex-col gap-7 sm:flex-row sm:items-start sm:gap-10">
        <img src="/ashwarya.webp" alt={`Portrait of ${PROFILE.name}`} width="176" height="176" className="h-44 w-44 shrink-0 rounded-full object-cover" style={{ objectPosition: '50% 18%', boxShadow: `0 0 0 4px #fff, 0 0 0 6px ${TEAL}` }} />
        <div className="min-w-0 flex-1">
          <h1 className="display m-0 text-[42px]">{PROFILE.name}</h1>
          <p className="m-0 mt-2 text-[17px]" style={{ color: SLATE }}>Built Boomerang for Frigga Cloud Labs.</p>
          <dl className="m-0 mt-5 max-w-[640px]">
            <Row label="College">{PROFILE.college}</Row>
            <Row label="Lives in">{PROFILE.location}</Row>
            <Row label="GitHub"><External href={PROFILE.github[1]}>{PROFILE.github[0]}</External></Row>
            <Row label="LinkedIn"><External href={PROFILE.linkedin[1]}>{PROFILE.linkedin[0]}</External></Row>
          </dl>
        </div>
      </div>

      <section className="card mt-10 p-6">
        <h2 className="m-0 text-[22px] font-bold">The project</h2>
        <p className="m-0 mt-2 max-w-[64ch] text-[16px] leading-[1.55]" style={{ color: SLATE }}>
          Boomerang stores every webhook event, retries failed deliveries safely, and shows exactly what happened. It guarantees at-least-once delivery and relies on the receiver checking the event ID, which is what stops a retry from charging a customer twice.
        </p>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="lift mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl px-5 text-[15px] font-bold text-white" style={{ background: '#14262f' }}>
          <Icon name="github" size={20} /> View the source on GitHub
        </a>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {DOCS.map(([title, path, note]) => (
            <a key={path} href={`${DOCS_URL}/${path}`} target="_blank" rel="noopener noreferrer" className="lift rounded-xl border p-3" style={{ borderColor: '#dfe6e3' }}>
              <span className="block text-[15px] font-bold">{title}</span>
              <span className="block text-[13.5px]" style={{ color: SLATE }}>{note}</span>
            </a>
          ))}
        </div>

        <dl className="m-0 mt-5">{STACK.map(([label, value]) => <Row key={label} label={label}>{value}</Row>)}</dl>
      </section>
    </div>
  );
}
