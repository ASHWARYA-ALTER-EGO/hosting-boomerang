import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

import { buildRoute, announce } from '../map/buildRoute.js';
import { useOrientation } from '../hooks/useOrientation.js';

const INK = '#182a36';
const ROUTE = '#087f78';
const RULE = '#75818a';
const OK = '#187a45';
const BAD = '#c62828';

/** Colour is never the only signal: each state has a word and a shape too. */
function trackStyle(state) {
  switch (state) {
    case 'closed':
      return { stroke: BAD, dash: '12 8', label: 'Closed' };
    case 'slow':
      return { stroke: RULE, dash: '2 7', label: 'Slow' };
    case 'signal-stop':
      return { stroke: BAD, dash: null, label: 'Stop signal' };
    default:
      return { stroke: ROUTE, dash: null, label: 'Open' };
  }
}

/** Receiver: a tick when delivered, a cross when the journey ended badly. */
function ReceiverNode({ x, y, status }) {
  if (status === 'delivered') {
    return (
      <g>
        <circle cx={x} cy={y} r="14" fill={OK} />
        <path
          d={`M ${x - 6} ${y} l 4 5 l 8 -9`}
          stroke="#fff"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    );
  }
  if (status === 'failed') {
    return (
      <g>
        <circle cx={x} cy={y} r="14" fill={BAD} />
        <path
          d={`M ${x - 5} ${y - 5} l 10 10 M ${x + 5} ${y - 5} l -10 10`}
          stroke="#fff"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>
    );
  }
  return <circle cx={x} cy={y} r="15" fill="#fbfcfb" stroke={INK} strokeWidth="4.5" />;
}

export default function TransitMap({ event, attempts = [], settings = {}, stale = false }) {
  const [openStop, setOpenStop] = useState(null);
  const orientation = useOrientation();
  const reduceMotion = useReducedMotion();

  const route = buildRoute(event, attempts, settings, { orientation });
  const sentence = stale ? 'Connection lost. The map is frozen.' : announce(route, event, attempts);

  if (route.empty) {
    return (
      <div className="border-y py-16 text-center" style={{ borderColor: '#e6e2d9', color: RULE }}>
        Select an event below to see its journey.
      </div>
    );
  }

  const { layout } = route;
  const vertical = layout.orientation === 'vertical';
  const track = trackStyle(route.track.toReceiver);
  const relayLeft = layout.relay.x - layout.relay.width / 2;
  const relayRight = layout.relay.x + layout.relay.width / 2;
  const relayTop = layout.relay.y - layout.relay.height / 2;
  const relayBottom = layout.relay.y + layout.relay.height / 2;

  // The detour leaves the relay, runs along the retry row, and rejoins the
  // line at the junction just before the receiver.
  const detourPath = vertical
    ? `M ${layout.relay.x} ${relayBottom} L ${layout.relay.x} ${layout.detourY} L 215 ${layout.detourY} L 215 ${layout.junction.y - 40} L ${layout.junction.x} ${layout.junction.y - 40}`
    : `M ${layout.relay.x} ${relayBottom} L ${layout.relay.x} ${layout.detourY} L ${layout.junction.x} ${layout.detourY} L ${layout.junction.x} ${layout.junction.y + 18}`;

  const hasDetour = route.stops.length > 0 || route.ghostStop;

  return (
    <figure className="m-0">
      <svg
        viewBox={layout.viewBox}
        className="w-full"
        role="img"
        aria-label={sentence}
        style={{ opacity: stale ? 0.45 : 1, maxHeight: vertical ? 540 : 300 }}
      >
        {/* Sender to the relay is always open: the event is already stored. */}
        <line
          x1={layout.sender.x}
          y1={layout.sender.y}
          x2={vertical ? layout.relay.x : relayLeft}
          y2={vertical ? relayTop : layout.relay.y}
          stroke={ROUTE}
          strokeWidth="10"
          strokeLinecap="round"
        />

        {/* Relay to the junction, then junction to the receiver. */}
        <line
          x1={vertical ? layout.relay.x : relayRight}
          y1={vertical ? relayBottom : layout.relay.y}
          x2={layout.junction.x}
          y2={layout.junction.y}
          stroke={track.stroke}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={track.dash ?? undefined}
        />
        <line
          x1={layout.junction.x}
          y1={layout.junction.y}
          x2={layout.receiver.x}
          y2={layout.receiver.y}
          stroke={route.status === 'delivered' ? OK : track.stroke}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={route.status === 'delivered' ? undefined : (track.dash ?? undefined)}
        />
        <text
          x={vertical ? layout.relay.x - 42 : (relayRight + layout.junction.x) / 2}
          y={vertical ? relayBottom + 90 : layout.relay.y - 18}
          textAnchor="middle"
          fontSize="12.5"
          fontWeight="600"
          letterSpacing="0.1em"
          fill={track.stroke}
        >
          {track.label.toUpperCase()}
        </text>

        {hasDetour && (
          <path
            d={detourPath}
            fill="none"
            stroke={RULE}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="1 10"
          />
        )}

        {/* Sender */}
        <circle
          cx={layout.sender.x}
          cy={layout.sender.y}
          r="15"
          fill="#fbfcfb"
          stroke={INK}
          strokeWidth="4.5"
        />
        <text
          x={vertical ? layout.sender.x + 26 : layout.sender.x}
          y={vertical ? layout.sender.y + 1 : layout.sender.y - 34}
          textAnchor={vertical ? 'start' : 'middle'}
          fontSize="16"
          fontWeight="700"
          letterSpacing="0.01em"
          fill={INK}
        >
          Sender
        </text>
        <text
          x={vertical ? layout.sender.x + 26 : layout.sender.x}
          y={vertical ? layout.sender.y + 17 : layout.sender.y - 18}
          textAnchor={vertical ? 'start' : 'middle'}
          fontSize="12"
          fill={RULE}
        >
          Payment service
        </text>

        {/* Boomerang, drawn as a pill because it holds the event. */}
        <rect
          x={relayLeft}
          y={relayTop}
          width={layout.relay.width}
          height={layout.relay.height}
          rx={layout.relay.height / 2}
          fill="#fbfcfb"
          stroke={INK}
          strokeWidth="3"
        />
        <text
          x={layout.relay.x}
          y={layout.relay.y - 2}
          textAnchor="middle"
          fontSize="16"
          fontWeight="600"
          fill={INK}
        >
          Boomerang
        </text>
        <text x={layout.relay.x} y={layout.relay.y + 13} textAnchor="middle" fontSize="11" fill={RULE}>
          Capture · Retry · Replay
        </text>

        {/* The junction: a gate while protection is on, a stop when refused. */}
        {route.junction.state === 'stopped' ? (
          <g>
            <circle cx={layout.junction.x} cy={layout.junction.y} r="13" fill={BAD} />
            <path
              d={`M ${layout.junction.x - 5} ${layout.junction.y - 5} l 10 10 M ${layout.junction.x + 5} ${layout.junction.y - 5} l -10 10`}
              stroke="#fff"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        ) : (
          route.gate.closed && (
            <g>
              <text
                x={vertical ? layout.junction.x + 26 : layout.junction.x}
                y={vertical ? layout.junction.y + 4 : layout.junction.y + 42}
                textAnchor={vertical ? 'start' : 'middle'}
                fontSize="11"
                fill={RULE}
              >
                Receiver checks id
              </text>
              <rect
                x={layout.junction.x - 7}
                y={layout.junction.y - 18}
                width="14"
                height="36"
                fill="#fbfcfb"
                stroke={INK}
                strokeWidth="2"
              />
              <path
                d={`M ${layout.junction.x - 7} ${layout.junction.y + 18} l 14 -36 M ${layout.junction.x - 7} ${layout.junction.y + 6} l 14 -24`}
                stroke={INK}
                strokeWidth="1.5"
              />
            </g>
          )
        )}

        <ReceiverNode x={layout.receiver.x} y={layout.receiver.y} status={route.status} />
        <text
          x={vertical ? layout.receiver.x + 26 : layout.receiver.x}
          y={vertical ? layout.receiver.y + 1 : layout.receiver.y - 34}
          textAnchor={vertical ? 'start' : 'middle'}
          fontSize="15"
          fontWeight="600"
          fill={INK}
        >
          Receiver
        </text>
        <text
          x={vertical ? layout.receiver.x + 26 : layout.receiver.x}
          y={vertical ? layout.receiver.y + 17 : layout.receiver.y - 18}
          textAnchor={vertical ? 'start' : 'middle'}
          fontSize="12"
          fill={RULE}
        >
          Your app
        </text>

        {/* One stop per retry that really happened. */}
        {route.stops.map((stop) => (
          <motion.g
            key={stop.id}
            initial={reduceMotion ? false : { scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.25 }}
            onClick={() => setOpenStop(stop)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpenStop(stop)}
            tabIndex={0}
            role="button"
            aria-label={`Retry ${stop.number}. ${stop.label}`}
            style={{ cursor: 'pointer' }}
          >
            <circle
              cx={stop.x}
              cy={stop.y}
              r="11"
              fill="#fbfcfb"
              stroke={INK}
              strokeWidth="2.5"
            />
            <text
              x={vertical ? stop.x + 20 : stop.x}
              y={vertical ? stop.y + 1 : stop.y + 30}
              textAnchor={vertical ? 'start' : 'middle'}
              fontSize="13"
              fontWeight="600"
              fill={INK}
            >
              Retry {stop.number}
            </text>
            {stop.delaySeconds != null && (
              <text
                x={vertical ? stop.x + 20 : stop.x}
                y={vertical ? stop.y + 17 : stop.y + 47}
                textAnchor={vertical ? 'start' : 'middle'}
                fontSize="12"
                fill={RULE}
                fontFamily="'IBM Plex Mono', monospace"
              >
                +{stop.delaySeconds}s
              </text>
            )}
          </motion.g>
        ))}

        {/* The next attempt: dashed, with a live countdown. Not yet real. */}
        {route.ghostStop && (
          <g>
            <motion.circle
              cx={route.ghostStop.x}
              cy={route.ghostStop.y}
              r="11"
              fill="none"
              stroke={RULE}
              strokeWidth="2"
              strokeDasharray="4 4"
              animate={reduceMotion ? {} : { opacity: [0.35, 1, 0.35] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <text
              x={vertical ? route.ghostStop.x + 20 : route.ghostStop.x}
              y={vertical ? route.ghostStop.y + 5 : route.ghostStop.y + 30}
              textAnchor={vertical ? 'start' : 'middle'}
              fontSize="12"
              fill={RULE}
              fontFamily="'IBM Plex Mono', monospace"
            >
              in {route.ghostStop.secondsRemaining}s
            </text>
          </g>
        )}

        {/* The depot: where a failed event waits for a replay. */}
        {route.status === 'failed' && (
          <g>
            <rect
              x={layout.depot.x - 16}
              y={layout.depot.y - 12}
              width="32"
              height="24"
              rx="2"
              fill="#fbfcfb"
              stroke={RULE}
              strokeWidth="2"
            />
            <path
              d={`M ${layout.depot.x - 16} ${layout.depot.y - 12} l 16 -10 l 16 10`}
              fill="none"
              stroke={RULE}
              strokeWidth="2"
            />
            <text
              x={layout.depot.x}
              y={layout.depot.y + 34}
              textAnchor="middle"
              fontSize="12"
              fill={RULE}
            >
              Depot
            </text>
          </g>
        )}
      </svg>

      <figcaption
        aria-live="polite"
        className="border-t px-1 py-3 text-[15px]"
        style={{ borderColor: '#e6e2d9', color: stale ? BAD : INK }}
      >
        {sentence}
      </figcaption>

      {openStop && (
        <div className="border-t p-3" style={{ borderColor: '#e6e2d9' }}>
          <div className="flex items-center justify-between">
            <strong>Retry {openStop.number}</strong>
            <button onClick={() => setOpenStop(null)} className="min-h-11 px-2 underline">
              Close
            </button>
          </div>
          <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-[15px]">
            <dt style={{ color: RULE }}>Started</dt>
            <dd className="mono">{new Date(openStop.startedAt).toLocaleTimeString()}</dd>
            <dt style={{ color: RULE }}>HTTP</dt>
            <dd className="mono">{openStop.httpStatus ?? 'n/a'}</dd>
            <dt style={{ color: RULE }}>Took</dt>
            <dd className="mono">{openStop.durationMs}ms</dd>
            <dt style={{ color: RULE }}>Trigger</dt>
            <dd>{openStop.trigger}</dd>
          </dl>
          {openStop.error && <p style={{ color: BAD }}>{openStop.error}</p>}
        </div>
      )}
    </figure>
  );
}
