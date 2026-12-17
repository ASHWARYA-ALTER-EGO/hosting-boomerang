import { useCallback, useState } from 'react';

import EndpointCard from '../components/relay/EndpointCard.jsx';
import DestinationCard from '../components/relay/DestinationCard.jsx';
import SendPanel from '../components/relay/SendPanel.jsx';
import RelayMap from '../components/relay/RelayMap.jsx';
import Inspector from '../components/relay/Inspector.jsx';
import Activity from '../components/relay/Activity.jsx';
import Card from '../components/relay/Card.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useHook } from '../hooks/useHook.js';
import { useFlights } from '../hooks/useFlights.js';
import { useOrientation } from '../hooks/useOrientation.js';
import { usePolling } from '../hooks/usePolling.js';
import { listEvents } from '../api/relay.js';
import { INK, SLATE, RULE, BAD, TEAL } from '../theme.js';

function EventRow({ event, selected, onSelect }) {
  return (
    <li>
      <button
        onClick={() => onSelect(event.eventId)}
        aria-pressed={selected}
        className="flex min-h-11 w-full items-center justify-between gap-3 border-t px-1 py-2 text-left hover:bg-black/[0.03]"
        style={{ borderColor: RULE, background: selected ? '#e6f2f1' : undefined }}
      >
        <span className="mono min-w-0 truncate text-[13px] font-bold">{event.eventId}</span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="text-[12px]" style={{ color: SLATE }}>
            {event.attemptCount} {event.attemptCount === 1 ? 'try' : 'tries'}
          </span>
          <StatusBadge status={event.status} size="sm" />
        </span>
      </button>
    </li>
  );
}

/**
 * The working page. Left: where events come from and go to. Centre: the live
 * map. Everything is real: a send is a POST, a packet is a stored event, and
 * the map is redrawn from what the server reports once a second.
 */
export default function RelayPage() {
  const { status, hook, error, update, startOver, retry } = useHook();

  if (status === 'loading') {
    return (
      <div className="px-5 py-8 md:px-10" style={{ color: SLATE }}>
        Setting up your private endpoint…
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="px-5 py-8 md:px-10">
        <p role="alert" className="m-0 border-l-4 px-3 py-2 text-[14px]" style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}>
          Could not create your endpoint: {error}
        </p>
        <button onClick={retry} className="mt-4 min-h-11 rounded-[6px] px-5 font-semibold" style={{ background: INK, color: '#fbfcfb' }}>
          Try again
        </button>
      </div>
    );
  }

  return <Workspace key={hook.token} hook={hook} update={update} startOver={startOver} />;
}

function Workspace({ hook, update, startOver }) {
  const orientation = useOrientation();
  const [selectedId, setSelectedId] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [tick, setTick] = useState(0);

  const fetchEvents = useCallback(() => listEvents(hook.token), [hook.token]);
  const events = usePolling(fetchEvents, 1000);
  const list = events.data?.events ?? [];
  const flights = useFlights(events.data?.events);

  const refresh = useCallback(async () => {
    setTick((n) => n + 1);
    await events.refresh();
  }, [events]);

  const pickEvent = (id) => {
    setSelectedNode(null);
    setSelectedId(id);
  };
  const pickNode = (id) => {
    setSelectedId(null);
    setSelectedNode(id);
  };
  const close = () => {
    setSelectedId(null);
    setSelectedNode(null);
  };

  const builtIn = !hook.destinationUrl;

  return (
    <div className="px-5 py-8 md:px-10">
      <p className="eyebrow m-0">A webhook relay you can use</p>
      <h1 className="display m-0 mt-3 max-w-[22ch] text-[40px] md:text-[56px]">
        Send events. Break the receiver. <span style={{ color: TEAL }}>Watch them come back.</span>
      </h1>
      <p className="m-0 mt-4 max-w-[62ch] text-[16px] leading-[1.55]" style={{ color: SLATE }}>
        This is a real endpoint, private to this browser. POST to it from anywhere, point it at your own server or at the built-in
        catcher, and watch each event travel, fail, retry and arrive. Cancel one mid-flight, replay one that gave up, or send the same id
        twice.
      </p>

      {events.stale && (
        <p role="alert" className="m-0 mt-4 border-l-4 px-3 py-2 text-[14px]" style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}>
          Connection lost. The map is showing the last data received.
        </p>
      )}

      <div className="mt-7 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-5">
          <SendPanel token={hook.token} onSent={refresh} />

          <Card title="Live map" aside={<span className="text-[12.5px]" style={{ color: SLATE }}>updates every second · click anything</span>}>
            <div className={orientation === 'vertical' ? 'mx-auto max-w-[420px]' : ''}>
              <RelayMap
                events={list}
                hook={hook}
                flights={flights}
                selectedId={selectedId}
                selectedNode={selectedNode}
                onSelectEvent={pickEvent}
                onSelectNode={pickNode}
                orientation={orientation}
              />
            </div>
          </Card>

          <DestinationCard key={hook.token} hook={hook} onUpdate={update} />

          <Card title={`Events (${events.data?.total ?? 0})`} aside={<span className="text-[12.5px]" style={{ color: SLATE }}>newest first</span>}>
            {list.length === 0 ? (
              <p className="m-0 text-[14px]" style={{ color: SLATE }}>
                No events yet. Use Send above.
              </p>
            ) : (
              <ul className="m-0 max-h-80 list-none overflow-y-auto p-0">
                {[...list].map((event) => (
                  <EventRow key={event.eventId} event={event} selected={selectedId === event.eventId} onSelect={pickEvent} />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5 xl:sticky xl:top-4">
          <Inspector token={hook.token} hook={hook} eventId={selectedId} node={selectedNode} onChanged={refresh} onClose={close} />
          <Activity token={hook.token} builtIn={builtIn} refreshKey={tick} />
          <EndpointCard hook={hook} onStartOver={startOver} />
        </div>
      </div>
    </div>
  );
}
