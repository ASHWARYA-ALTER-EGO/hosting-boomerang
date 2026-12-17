import { Mark } from './Brand.jsx';
import Icon from './Icons.jsx';
import { REPO_URL } from '../links.js';

const LINKS = [
  ['how', 'How it works'],
  ['relay', 'Relay'],
  ['proof', 'Proof'],
  ['about', 'About'],
];

export default function TopNav({ route, onNavigate, connected }) {
  return (
    <header className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur" style={{ borderColor: 'var(--color-hair)' }}>
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-1 px-5 py-2.5 md:px-8">
        <button onClick={() => onNavigate('how')} className="flex items-center gap-2.5" aria-label="Boomerang home">
          <Mark size={30} />
          <span className="text-[21px] font-extrabold tracking-tight">Boomerang</span>
        </button>

        <nav aria-label="Sections" className="order-3 -mx-1 flex w-full gap-1 md:order-none md:mx-0 md:w-auto">
          {LINKS.map(([id, label]) => (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              aria-current={route === id ? 'page' : undefined}
              className="min-h-10 flex-1 whitespace-nowrap rounded-full px-2 text-[14px] font-semibold md:flex-none md:px-4 md:text-[15px]"
              style={{ background: route === id ? '#e3f1ef' : 'transparent', color: route === id ? '#087f78' : '#3c4a52' }}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-2 text-[13px] font-semibold sm:flex" style={{ color: connected ? '#187a45' : '#c62828' }}>
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: connected ? '#187a45' : '#c62828' }} />
            {connected ? 'Live' : 'Offline'}
          </span>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="lift flex min-h-10 items-center gap-2 rounded-full border px-4 text-[14px] font-bold" style={{ borderColor: '#14262f' }}>
            <Icon name="github" size={18} />
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </div>
      </div>
    </header>
  );
}
