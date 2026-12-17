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
    <header className="sticky top-0 z-20 border-b-2 border-ink bg-paper">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-1 px-5 pt-2.5 md:px-8 md:py-0">
        <button onClick={() => onNavigate('how')} className="flex items-center gap-2.5 md:py-3" aria-label="Boomerang home">
          <Mark size={30} />
          <span className="font-serif text-[26px] font-semibold tracking-tight">Boomerang</span>
        </button>

        <nav aria-label="Sections" className="order-3 flex w-full gap-1 md:order-none md:w-auto">
          {LINKS.map(([id, label]) => (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              aria-current={route === id ? 'page' : undefined}
              className={`min-h-11 flex-1 whitespace-nowrap border-b-4 px-2 text-[15px] font-bold md:flex-none md:px-4 ${route === id ? 'border-route text-route' : 'border-transparent text-ink hover:border-hair'}`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-4 md:py-3">
          <span className={`hidden text-[14px] font-bold sm:block ${connected ? 'text-ok' : 'text-bad'}`}>{connected ? 'Live' : 'Offline'}</span>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-2 border-2 border-ink px-4 text-[14px] font-bold hover:bg-ink hover:text-white">
            <Icon name="github" size={18} />
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </div>
      </div>
    </header>
  );
}
