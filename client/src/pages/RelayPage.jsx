import { useCallback, useState } from 'react';

import EndpointCard from '../components/relay/EndpointCard.jsx';
import DestinationPanel from '../components/relay/DestinationPanel.jsx';
import SendPanel from '../components/relay/SendPanel.jsx';
import RelayMap from '../components/relay/RelayMap.jsx';
import Inspector from '../components/relay/Inspector.jsx';
import Activity from '../components/relay/Activity.jsx';
import Card from '../components/relay/Card.jsx';
import { useHook } from '../hooks/useHook.js';
import { useFlights } from '../hooks/useFlights.js';
import { useOrientation } from '../hooks/useOrientation.js';
import { usePolling } from '../hooks/usePolling.js';
import { listEvents } from '../api/relay.js';
import { INK, SLATE, RULE, BAD } from '../theme.js';

function statusText(event) {
  const tries = `${event.attemptCount} ${event.attemptCount === 1 ? 'try' : 'tries'}`;
  if (event.status === 'delivered') return `Delivered after ${tries}`;
  if (event.status === 'failed') return `Gave up after ${tries}`;
  if (event.status === 'cancelled') return 'Cancelled';
  return event.attemptCount > 0 ? `Waiting to retry (${tries} so far)` : 'Waiting for its first try';
}

function LogRow({ event, selected, onSelect }) {
  return (
    <li>
      <button
        onClick={() => onSelect(event.eventId)}
        aria-pressed={selected}
        className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 border-t px-1 py-2 text-left hover:bg-black/[0.03]"
        style={{ borderColor: RULE, background: selected ? '#e6f2f1' : undefined }}
      >
        <span className="mono text-[14px] font-bold">{event.eventId}</span>
        <span className="text-[13.5px]" style={{ color: SLATE }}>{statusText(event)}</span>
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

  return (
    <div className="px-5 py-8 md:px-10">
      <h1 className="display m-0 text-[36px] md:text-[48px]">The relay</h1>
      <p className="m-0 mt-3 max-w-[60ch] text-[17px] leading-[1.5]" style={{ color: SLATE }}>
        Send payments, break the receiver, and watch Boomerang bring them back. Everything here is a real request to a real server.
      </p>

      {events.stale && (
        <p role="alert" className="m-0 mt-4 border-l-4 px-3 py-2 text-[14px]" style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}>
          Connection lost. The map shows the last data received.
        </p>
      )}

      {/* The stage: send, watch, destination, side by side. */}
      <section className="stage mt-6 grid gap-6 rounded-[14px] p-5 xl:grid-cols-[200px_minmax(0,1fr)_250px] xl:p-6" aria-label="Send, watch and deliver">
        <div>
          <p className="stage-step">Step 1: Send</p>
          <SendPanel token={hook.token} onSent={refresh} />
        </div>

        <div className="min-w-0 xl:order-none">
          <p className="stage-step">Step 2: Watch</p>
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
          <p className="m-0 mt-2 text-[13px]" style={{ color: '#9fb2ba' }}>Click any dot or stop for details. Updates every second.</p>
        </div>

        <div>
          <p className="stage-step">Step 3: Destination</p>
          <DestinationPanel hook={hook} onUpdate={update} />
        </div>
      </section>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Inspector token={hook.token} eventId={selectedId} node={selectedNode} onChanged={refresh} onClose={close} />
        <Card title={`Delivery log (${events.data?.total ?? 0})`}>
          {list.length === 0 ? (
            <p className="m-0 text-[14.5px]" style={{ color: SLATE }}>Nothing sent yet. Press Send 1 payment.</p>
          ) : (
            <ul className="m-0 max-h-80 list-none overflow-y-auto p-0">
              {list.map((event) => (
                <LogRow key={event.eventId} event={event} selected={selectedId === event.eventId} onSelect={pickEvent} />
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Activity token={hook.token} builtIn={!hook.destinationUrl} refreshKey={tick} />
      </div>
      <div className="mt-6">
        <EndpointCard hook={hook} onStartOver={startOver} />
      </div>
    </div>
  );
}
