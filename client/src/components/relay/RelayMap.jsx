import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';

import { LAYOUTS, placePackets, flightPath, trackState } from '../../map/relayLayout.js';
// The map sits on a dark stage, so it has its own light-on-dark colours.
const INK = '#182a36';
const PAPER = '#fbfcfb';
const TEAL = '#087f78';
const SLATE = '#56636c';
const OK = '#187a45';
const BAD = '#c62828';
const AMBER = '#b7791f';

// How each lane looks. Shape and colour both change, so it reads without colour.
const PACKET = {
  queue: { fill: PAPER, stroke: TEAL, glyph: '' },
  flying: { fill: TEAL, stroke: TEAL, glyph: '' },
  retry: { fill: AMBER, stroke: AMBER, glyph: '' },
  delivered: { fill: OK, stroke: OK, glyph: '✓' },
  failed: { fill: BAD, stroke: BAD, glyph: '✕' },
  cancelled: { fill: '#aab2b8', stroke: '#aab2b8', glyph: '-' },
};

const TRACK = {
  open: { color: TEAL, dash: undefined, note: 'open' },
  closed: { color: BAD, dash: '7 7', note: 'refusing connections' },
  slow: { color: AMBER, dash: '3 7', note: 'answering too slowly' },
  stop: { color: BAD, dash: undefined, note: 'rejecting events' },
  lossy: { color: AMBER, dash: '2 6', note: 'replies get lost' },
  unknown: { color: '#aab2b8', dash: '7 7', note: 'no attempt yet' },
};

// Where a one-off burst appears, and in what colour, for each kind of attempt.
const BURST = {
  delivered: { at: 'destination', color: OK },
  rejected: { at: 'destination', color: BAD },
  no_reply: { at: 'destination', color: AMBER },
  server_error: { at: 'gate', color: BAD },
  refused: { at: 'gate', color: BAD },
};

function Packet({ place, event, flight, layout, selected, onSelect, reduce }) {
  const controls = useAnimationControls();
  const lastFlight = useRef(null);
  // A brand new event slides in from the sender. One that was already there
  // when the page opened simply appears where it belongs.
  const [fromSender] = useState(() => Date.now() - new Date(event.createdAt).getTime() < 2500);

  useEffect(() => {
    let live = true;

    async function settle() {
      if (flight && flight.id !== lastFlight.current && !reduce) {
        lastFlight.current = flight.id;
        const path = flightPath(flight.kind, layout, { x: place.x, y: place.y });
        await controls.start({ x: path.x, y: path.y, transition: { duration: 1.5, ease: 'easeInOut' } });
      }
      if (live) {
        controls.start({
          x: place.x,
          y: place.y,
          opacity: 1,
          transition: reduce ? { duration: 0 } : { type: 'spring', stiffness: 110, damping: 17 },
        });
      }
    }

    settle();
    return () => {
      live = false;
    };
    // The packet re-settles when it moves lane or a new attempt arrives, and
    // not on every re-render, which would restart a flight in progress.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight?.id, place.x, place.y, reduce]);

  const look = PACKET[place.lane];
  const start = fromSender && !reduce ? layout.sender : place;

  return (
    <motion.g
      initial={{ x: start.x, y: start.y, opacity: 0 }}
      animate={controls}
      style={{ cursor: 'pointer' }}
      role="button"
      tabIndex={0}
      aria-label={`Event ${event.eventId}, ${event.status}`}
      aria-pressed={selected}
      onClick={() => onSelect(event.eventId)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(event.eventId);
        }
      }}
    >
      <title>{`${event.eventId}: ${event.status}, ${event.attemptCount} attempt${event.attemptCount === 1 ? '' : 's'}`}</title>
      {place.lane === 'flying' && <circle r="10" fill="none" stroke={TEAL} strokeWidth="2" className="breathe" />}
      {selected && <circle r="17" fill="none" stroke={INK} strokeWidth="1.6" strokeDasharray="3 3" />}
      <circle r="9" fill={look.fill} stroke={look.stroke} strokeWidth="2.4" />
      {look.glyph && (
        <text y="4.2" textAnchor="middle" fontSize="13" fontWeight="700" fill={PAPER}>
          {look.glyph}
        </text>
      )}
    </motion.g>
  );
}

function Burst({ flight, layout, reduce }) {
  const spec = BURST[flight.kind];
  if (!spec || reduce) return null;
  const at = layout[spec.at];

  return (
    <motion.circle
      key={flight.id}
      cx={at.x}
      cy={at.y}
      fill="none"
      stroke={spec.color}
      strokeWidth="3"
      initial={{ r: 8, opacity: 0 }}
      animate={{ r: 42, opacity: [0, 0.85, 0] }}
      transition={{ delay: 0.75, duration: 0.8, ease: 'easeOut' }}
      pointerEvents="none"
    />
  );
}

/** A node on the line. It can be focused and opened, like a button. */
function Node({ id, selected, onSelect, label, children }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={selected}
      style={{ cursor: 'pointer' }}
      onClick={() => onSelect(id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(id);
        }
      }}
    >
      {children}
    </g>
  );
}

/**
 * The live map. Every packet is a real stored event, placed by where that
 * event actually is; the line to the destination shows how the destination is
 * actually behaving; and an attempt plays out when one actually happens.
 * Click a packet to inspect that event, or a node to inspect that part.
 */
export default function RelayMap({ events, hook, flights, selectedId, selectedNode, onSelectEvent, onSelectNode, orientation }) {
  const reduce = useReducedMotion();
  const layout = LAYOUTS[orientation];
  const { packets, overflow } = useMemo(() => placePackets(events, layout), [events, layout]);
  const byId = useMemo(() => new Map(events.map((e) => [e.eventId, e])), [events]);

  const track = TRACK[trackState(hook, events)];
  const horizontal = layout.orientation === 'horizontal';
  const { sender, relay, gate, destination } = layout;

  const waiting = events.filter((e) => e.status === 'pending' && e.attemptCount === 0).length;
  const retrying = events.filter((e) => e.status === 'pending' && e.attemptCount > 0).length;
  const builtIn = !hook.destinationUrl;
  const destinationName = builtIn ? 'Test receiver' : new URL(hook.destinationUrl).host;

  // The line is drawn in two halves so each can carry its own meaning.
  const into = horizontal
    ? `M ${sender.x + 26} ${sender.y} L ${relay.x - relay.width / 2} ${relay.y}`
    : `M ${sender.x} ${sender.y + 26} L ${relay.x} ${relay.y - relay.height / 2}`;
  const out = horizontal
    ? `M ${relay.x + relay.width / 2} ${relay.y} L ${destination.x - 32} ${destination.y}`
    : `M ${relay.x} ${relay.y + relay.height / 2} L ${destination.x} ${destination.y - 32}`;

  return (
    <svg
      viewBox={layout.viewBox}
      className="block h-auto w-full"
      role="group"
      aria-label="Live map: events moving from your system, through Boomerang, to the destination"
    >
      {/* Tracks */}
      <path d={into} stroke={TEAL} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d={out} stroke={track.color} strokeWidth="6" strokeLinecap="round" strokeDasharray={track.dash} fill="none" />
      <path d={layout.retryPath} stroke={SLATE} strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" fill="none" />

      {/* The checkpoint where a receiver decides whether it has seen an id. */}
      <g transform={`translate(${gate.x} ${gate.y})`}>
        <rect x="-8" y="-18" width="16" height="36" rx="3" fill={PAPER} stroke={INK} strokeWidth="2.4" transform="rotate(12)" />
        <text x={horizontal ? 0 : -20} y={horizontal ? 38 : 4} textAnchor={horizontal ? 'middle' : 'end'} fontSize="13" fill={SLATE}>
          {builtIn ? (hook.catcherIdempotent ? 'checks the id' : 'skips the id check') : 'your server'}
        </text>
      </g>

      {/* Sender */}
      <Node id="sender" selected={selectedNode === 'sender'} onSelect={onSelectNode} label="Your system. Open details.">
        <circle cx={sender.x} cy={sender.y} r="24" fill={PAPER} stroke={INK} strokeWidth="3.4" />
        <text x={sender.x} y={sender.y + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>
          POST
        </text>
        <text x={sender.x} y={sender.y - 38} textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>
          Your system
        </text>
      </Node>

      {/* Boomerang */}
      <Node id="relay" selected={selectedNode === 'relay'} onSelect={onSelectNode} label="Boomerang. Open details.">
        <rect
          x={relay.x - relay.width / 2}
          y={relay.y - relay.height / 2}
          width={relay.width}
          height={relay.height}
          rx={relay.height / 2}
          fill={PAPER}
          stroke={INK}
          strokeWidth="3.4"
        />
        <text x={relay.x} y={relay.y + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>
          Boomerang
        </text>
        <text x={relay.x} y={relay.y + relay.height / 2 + 22} textAnchor="middle" fontSize="13" fill={SLATE}>
          {`${waiting} queued · ${retrying} retrying`}
        </text>
      </Node>

      {/* Destination */}
      <Node id="destination" selected={selectedNode === 'destination'} onSelect={onSelectNode} label="The destination. Open details.">
        <circle cx={destination.x} cy={destination.y} r="28" fill={PAPER} stroke={INK} strokeWidth="3.4" />
        <text x={destination.x} y={destination.y + 6} textAnchor="middle" fontSize="20" fontWeight="700" fill={OK}>
          {builtIn ? '◎' : '↗'}
        </text>
        <text x={horizontal ? destination.x : destination.x + 42} y={horizontal ? destination.y - 42 : destination.y + 4} textAnchor={horizontal ? 'middle' : 'start'} fontSize="13" fontWeight="700" fill={INK}>
          {destinationName.length > 22 ? `${destinationName.slice(0, 21)}…` : destinationName}
        </text>
        <text x={destination.x} y={destination.y + (horizontal ? 52 : 52)} textAnchor="middle" fontSize="13" fill={SLATE}>
          {track.note}
        </text>
      </Node>

      {/* Lane captions and overflow counts */}
      {[
        ['retry', 'waiting to retry'],
        ['delivered', 'delivered'],
        ['failed', 'gave up'],
        ['cancelled', 'cancelled'],
      ].map(([lane, text]) => (
        <text key={lane} x={layout.labels[lane].x} y={layout.labels[lane].y} textAnchor={layout.labels[lane].anchor ?? 'start'} fontSize="13" fill={SLATE}>
          {overflow[lane] ? `${text} (+${overflow[lane]} more)` : text}
        </text>
      ))}
      {overflow.queue && (
        <text x={relay.x + relay.width / 2 - 14} y={relay.y + 4} textAnchor="end" fontSize="13" fontWeight="700" fill={SLATE}>
          {`+${overflow.queue}`}
        </text>
      )}

      {/* One burst per real attempt, at the place that attempt reached. */}
      {Object.values(flights).map((flight) => (
        <Burst key={flight.id} flight={flight} layout={layout} reduce={reduce} />
      ))}

      {packets.map((place) => {
        const event = byId.get(place.eventId);
        return (
          <Packet
            key={place.eventId}
            place={place}
            event={event}
            flight={flights[place.eventId]}
            layout={layout}
            selected={selectedId === place.eventId}
            onSelect={onSelectEvent}
            reduce={reduce}
          />
        );
      })}

      {/* A quiet hint when there is nothing to look at yet. */}
      {events.length === 0 && (
        <text x={horizontal ? 320 : 180} y={horizontal ? 240 : 340} textAnchor="middle" fontSize="14" fill={SLATE}>
          Press “Send” on the left and watch it travel.
        </text>
      )}
    </svg>
  );
}
