import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { buildRoute, announce } from '../map/buildRoute.js';
import { useOrientation } from '../hooks/useOrientation.js';

const INK = '#1b2a41';
const TEAL = '#0f766e';
const RED = '#b42318';
const GREEN = '#15803d';
const MUTED = '#8a94a6';

/** Colour is never the only signal: each state also has a word and a shape. */
function segmentStyle(state) {
  switch (state) {
    case 'closed':
      return { stroke: RED, dash: '10 8', label: 'Closed' };
    case 'slow':
      return { stroke: MUTED, dash: '2 6', label: 'Slow' };
    case 'signal-stop':
      return { stroke: RED, dash: null, label: 'Stop signal' };
    default:
      return { stroke: TEAL, dash: null, label: 'Open' };
  }
}

function stopColour(outcome) {
  if (outcome === 'delivered') return GREEN;
  if (outcome === 'failed') return RED;
  return INK;
}

export default function TransitMap({ event, attempts = [], settings = {}, stale = false }) {
  const [openStop, setOpenStop] = useState(null);
  const orientation = useOrientation();
  // Reduced motion replaces travel with an instant change of state.
  const reduceMotion = useReducedMotion();

  const route = buildRoute(event, attempts, settings, { orientation });
  const vertical = orientation === 'vertical';
  const { stations } = route.layout;
  const sentence = stale ? 'Connection lost. The map is frozen.' : announce(route, event, attempts);

  if (route.empty) {
    return (
      <div className="border p-6 text-center text-sm" style={{ color: MUTED }}>
        Select an event to see its journey.
      </div>
    );
  }

  const toReceiver = segmentStyle(route.segments[1].state);

  return (
    <figure className="m-0" style={{ background: '#faf8f4' }}>
      <svg
        viewBox={route.layout.viewBox}
        className="w-full"
        role="img"
        aria-label={sentence}
        style={{ opacity: stale ? 0.5 : 1 }}
      >
        {/* Sender to Boomerang is always open: the event is already stored. */}
        <line
          x1={stations.sender.x}
          y1={stations.sender.y}
          x2={stations.boomerang.x}
          y2={stations.boomerang.y}
          stroke={TEAL}
          strokeWidth="4"
        />

        <line
          x1={stations.boomerang.x}
          y1={stations.boomerang.y}
          x2={stations.receiver.x}
          y2={stations.receiver.y}
          stroke={toReceiver.stroke}
          strokeWidth="4"
          strokeDasharray={toReceiver.dash ?? undefined}
        />
        <text
          x={vertical ? stations.boomerang.x + 70 : 555}
          y={vertical ? (stations.boomerang.y + stations.receiver.y) / 2 : 86}
          textAnchor="middle"
          fontSize="12"
          fill={toReceiver.stroke}
        >
          {toReceiver.label}
        </text>

        {/* The detour: where retries wait. Drawn only when one has happened. */}
        {(route.stops.length > 0 || route.ghostStop) && (
          <path
            d={
              vertical
                ? `M ${stations.boomerang.x} ${stations.boomerang.y} L 200 ${stations.boomerang.y} L 200 ${stations.receiver.y - 40}`
                : `M ${stations.boomerang.x} ${stations.boomerang.y} L ${stations.boomerang.x} 190 L 700 190`
            }
            fill="none"
            stroke={MUTED}
            strokeWidth="2"
            strokeDasharray="4 4"
          />
        )}

        {route.stations.map((station) => (
          <g key={station.id}>
            <circle
              cx={station.x}
              cy={station.y}
              r="12"
              fill="#faf8f4"
              stroke={INK}
              strokeWidth="3"
            />
            <text
              x={vertical ? station.x + 24 : station.x}
              y={vertical ? station.y + 5 : station.y - 24}
              textAnchor={vertical ? 'start' : 'middle'}
              fontSize="13"
              fill={INK}
            >
              {station.label}
            </text>
          </g>
        ))}

        {/* The gate sits before the receiver and turns duplicates away. */}
        <g>
          <rect
            x={vertical ? stations.receiver.x - 22 : 648}
            y={vertical ? stations.receiver.y - 50 : 78}
            width={vertical ? 44 : 4}
            height={vertical ? 4 : 44}
            fill={route.gate.open ? MUTED : RED}
          />
          <text
            x={vertical ? stations.receiver.x + 52 : 650}
            y={vertical ? stations.receiver.y - 28 : 138}
            textAnchor="middle"
            fontSize="11"
            fill={route.gate.open ? MUTED : RED}
          >
            {route.gate.open ? 'Gate open' : 'Gate checking'}
          </text>
        </g>

        {route.stops.map((stop) => (
          <motion.g
            key={stop.id}
            initial={reduceMotion ? false : { scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.25 }}
            onClick={() => setOpenStop(stop)}
            tabIndex={0}
            role="button"
            aria-label={`Attempt ${stop.number}. ${stop.label}`}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpenStop(stop)}
            style={{ cursor: 'pointer' }}
          >
            <circle cx={stop.x} cy={stop.y} r="9" fill={stopColour(stop.outcome)} />
            <text x={stop.x} y={stop.y + 4} textAnchor="middle" fontSize="10" fill="#fff">
              {stop.number}
            </text>
            <text x={stop.x} y={stop.y + 26} textAnchor="middle" fontSize="10" fill={INK}>
              {stop.httpStatus ?? 'no reply'}
            </text>
          </motion.g>
        ))}

        {route.ghostStop && (
          <g>
            <motion.circle
              cx={route.ghostStop.x}
              cy={route.ghostStop.y}
              r="9"
              fill="none"
              stroke={MUTED}
              strokeWidth="2"
              strokeDasharray="3 3"
              animate={reduceMotion ? {} : { opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <text
              x={route.ghostStop.x}
              y={route.ghostStop.y + 26}
              textAnchor="middle"
              fontSize="10"
              fill={MUTED}
            >
              in {route.ghostStop.secondsRemaining}s
            </text>
          </g>
        )}

        {/* The train. Square when parked, so shape carries meaning too. */}
        {route.marker && !stale && (
          <motion.rect
            // Keyed by the event, not by the poll, so position animates
            // smoothly rather than restarting once a second.
            key={`${route.eventId}-train`}
            animate={{ x: route.marker.x - 10, y: route.marker.y - 8 }}
            initial={false}
            transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 60, damping: 18 }}
            width="20"
            height="16"
            rx={route.marker.at === 'depot' ? 0 : 8}
            fill={route.status === 'failed' ? RED : route.status === 'delivered' ? GREEN : INK}
          />
        )}

        {route.status === 'delivered' && (
          <text x="710" y="60" textAnchor="middle" fontSize="18" fill={GREEN}>
            ✓
          </text>
        )}
      </svg>

      <figcaption
        aria-live="polite"
        className="border-t px-3 py-2 text-sm"
        style={{ color: stale ? RED : INK }}
      >
        {sentence}
      </figcaption>

      {openStop && (
        <div className="border-t p-3 text-sm">
          <div className="flex items-center justify-between">
            <strong>Attempt {openStop.number}</strong>
            <button onClick={() => setOpenStop(null)} className="min-h-11 px-2">
              Close
            </button>
          </div>
          <dl className="grid grid-cols-2 gap-1">
            <dt style={{ color: MUTED }}>Started</dt>
            <dd>{new Date(openStop.startedAt).toLocaleTimeString()}</dd>
            <dt style={{ color: MUTED }}>HTTP status</dt>
            <dd>{openStop.httpStatus ?? 'no reply'}</dd>
            <dt style={{ color: MUTED }}>Took</dt>
            <dd>{openStop.durationMs}ms</dd>
            <dt style={{ color: MUTED }}>Trigger</dt>
            <dd>{openStop.trigger}</dd>
          </dl>
          {openStop.error && <p style={{ color: RED }}>{openStop.error}</p>}
        </div>
      )}
    </figure>
  );
}
