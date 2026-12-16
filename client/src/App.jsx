import { useCallback, useState } from 'react';

import { usePolling } from './hooks/usePolling.js';
import { listEvents, getEvent } from './api/events.js';
import { getSettings } from './api/settings.js';
import { getLedger } from './api/ledger.js';

import { Wordmark } from './components/Brand.jsx';
import SendEvent from './components/SendEvent.jsx';
import Controls from './components/Controls.jsx';
import Ledger from './components/Ledger.jsx';
import EventList from './components/EventList.jsx';
import EventDetail from './components/EventDetail.jsx';
import Scenarios from './components/Scenarios.jsx';
import DemoTools from './components/DemoTools.jsx';
import TransitMap from './components/TransitMap.jsx';
import StatRow from './components/StatRow.jsx';

const HAIR = '#e6e2d9';

/** The headline above the map: what this journey is actually about. */
function JourneyHeading({ event, ledger }) {
  if (!event) {
    return <h1 className="m-0 text-[28px] font-bold">No journey selected</h1>;
  }

  const row = ledger?.find((r) => r.type === event.type);
  const title =
    event.type === 'payment.completed'
      ? `Payment ₹${(event.payload.amountPaise / 100).toLocaleString('en-IN')}`
      : event.type === 'order.placed'
        ? `Order ${event.payload.item}`
        : 'Notification';

  return (
    <div>
      <h1 className="m-0 text-[30px] font-bold leading-tight">{title}</h1>
      <p className="mono m-0 mt-1 text-[14px]" style={{ color: '#75818a' }}>
        {event.eventId}
        {event.payload.orderId ? ` · ${event.payload.orderId}` : ''}
      </p>
      <div className="mt-4">
        <StatRow event={event} ledgerRow={row} />
      </div>
    </div>
  );
}

export default function App() {
  const [selectedId, setSelectedId] = useState(null);

  // One poll a second. Each panel reads its own slice of the result.
  const events = usePolling(() => listEvents({ limit: 25 }), 1000);
  const settings = usePolling(getSettings, 1000);
  const ledger = usePolling(getLedger, 1000);

  const fetchSelected = useCallback(
    () => (selectedId ? getEvent(selectedId) : Promise.resolve(null)),
    [selectedId]
  );
  const selected = usePolling(fetchSelected, 1000, [selectedId]);

  const refreshAll = useCallback(() => {
    events.refresh();
    settings.refresh();
    ledger.refresh();
    selected.refresh();
  }, [events, settings, ledger, selected]);

  const disconnected = events.stale && settings.stale;
  const event = selected.data?.event ?? null;

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16">
      <header
        className="flex flex-wrap items-center justify-between gap-3 border-b py-4"
        style={{ borderColor: HAIR }}
      >
        <Wordmark />
        <DemoTools onChanged={refreshAll} />
      </header>

      {events.loading && !events.data && <p className="mt-6">Connecting to server…</p>}

      {disconnected && (
        <p
          role="alert"
          className="mt-4 border-l-4 px-3 py-2"
          style={{ borderColor: '#c62828', background: '#fdeceb', color: '#c62828' }}
        >
          Connection lost. Showing the last data received; nothing is updating.
        </p>
      )}

      <main className="mt-6">
        <JourneyHeading event={event} ledger={ledger.data?.ledger} />

        <div className="mt-5">
          <TransitMap
            event={event}
            attempts={event?.attempts ?? []}
            settings={settings.data?.settings ?? {}}
            stale={disconnected}
          />
        </div>

        <div
          className="mt-8 grid gap-8 border-t pt-6 md:grid-cols-2 lg:grid-cols-3"
          style={{ borderColor: HAIR }}
        >
          <SendEvent onSent={refreshAll} />
          <Controls settings={settings.data?.settings} onChange={refreshAll} />
          <Ledger ledger={ledger.data?.ledger} receipts={ledger.data?.receipts} />
        </div>

        <div
          className="mt-8 grid gap-8 border-t pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
          style={{ borderColor: HAIR }}
        >
          <div>
            <h2 className="m-0 mb-2 text-[15px] font-semibold uppercase tracking-wide">Events</h2>
            <EventList events={events.data?.events} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
          <EventDetail event={event} onChanged={refreshAll} />
        </div>

        <div className="mt-8">
          <Scenarios />
        </div>
      </main>
    </div>
  );
}
