/**
 * Status always carries a word and a shape, not colour alone, so the state
 * is readable in greyscale and by a colour-blind reader.
 */
const STATES = {
  delivered: { label: 'Delivered', glyph: '✓', fg: '#187a45', bg: '#e8f5ec', border: '#bfe3cc' },
  failed: { label: 'Failed', glyph: '✕', fg: '#c62828', bg: '#fdeceb', border: '#f3c9c7' },
  delivering: { label: 'Delivering', glyph: '→', fg: '#087f78', bg: '#e6f2f1', border: '#bcdedb' },
  pending: { label: 'Waiting', glyph: '⟳', fg: '#182a36', bg: '#f0efe9', border: '#ddd9cf' },
  retrying: { label: 'Retrying', glyph: '⟳', fg: '#087f78', bg: '#e6f2f1', border: '#bcdedb' },
  cancelled: { label: 'Cancelled', glyph: '-', fg: '#5d6a73', bg: '#eef0ef', border: '#d8dad5' },
  blocked: { label: 'Blocked', glyph: '⊘', fg: '#182a36', bg: '#f0efe9', border: '#ddd9cf' },
};

export default function StatusBadge({ status, size = 'md' }) {
  const state = STATES[status] ?? STATES.pending;
  const padding = size === 'sm' ? 'px-2 py-0.5 text-[13px]' : 'px-3 py-1 text-[15px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${padding}`}
      style={{ color: state.fg, background: state.bg, borderColor: state.border }}
    >
      <span aria-hidden="true">{state.glyph}</span>
      {state.label}
    </span>
  );
}
