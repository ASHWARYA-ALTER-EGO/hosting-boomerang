import { RULE, PAPER } from '../../theme.js';

/** The one container the relay page is built from. */
export default function Card({ title, aside, children, className = '' }) {
  return (
    <section className={`min-w-0 rounded-[8px] border ${className}`} style={{ borderColor: RULE, background: PAPER }}>
      {(title || aside) && (
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-5 py-3" style={{ borderColor: RULE }}>
          <h2 className="m-0 text-[16px] font-bold">{title}</h2>
          {aside}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
