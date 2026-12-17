export default function Card({ title, children, className = '' }) {
  return (
    <section className={`card min-w-0 ${className}`}>
      {title && <h2 className="m-0 border-b px-5 py-3 text-[16px] font-bold" style={{ borderColor: 'var(--color-hair)' }}>{title}</h2>}
      <div className="p-5">{children}</div>
    </section>
  );
}
