import { useCallback, useState } from 'react';

import { usePolling } from './hooks/usePolling.js';
import { listEvents, getEvent } from './api/events.js';
import { getSettings } from './api/settings.js';
import { getLedger } from './api/ledger.js';

import SendEvent from './components/SendEvent.jsx';
import Controls from './components/Controls.jsx';
import Ledger from './components/Ledger.jsx';
import EventList from './components/EventList.jsx';
import EventDetail from './components/EventDetail.jsx';
import Scenarios from './components/Scenarios.jsx';
import TransitMap from './components/TransitMap.jsx';
import DemoTools from './components/DemoTools.jsx';

export default function App() {
  const [selectedId, setSelectedId] = useState(null);

  // One poll per second, as the brief asks. Each panel reads its own slice.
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

  return (
    <div className="mx-auto max-w-5xl p-4 text-slate-900">
      <header className="border-b pb-3">
        <h1 className="text-2xl font-bold">Boomerang</h1>
        <p className="text-slate-600">Failed events come back. Duplicates don&apos;t.</p>
      </header>

      {events.loading && !events.data && <p className="mt-4">Connecting to server…</p>}

      {disconnected && (
        <p role="alert" className="mt-4 border-l-4 border-red-700 bg-red-50 p-2 text-sm text-red-800">
          Connection lost. Showing the last data received, nothing is being updated.
        </p>
      )}

      <div className="mt-4 border-b pb-4">
        <TransitMap
          event={selected.data?.event}
          attempts={selected.data?.event?.attempts ?? []}
          settings={settings.data?.settings ?? {}}
          stale={disconnected}
        />
      </div>

      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <SendEvent onSent={refreshAll} />
        <Controls settings={settings.data?.settings} onChange={refreshAll} />
      </div>

      <div className="mt-6 border-t pt-4">
        <Ledger ledger={ledger.data?.ledger} receipts={ledger.data?.receipts} />
      </div>

      <div className="mt-6 border-t pt-4">
        <DemoTools onChanged={refreshAll} />
      </div>

      <div className="mt-6 grid gap-6 border-t pt-4 md:grid-cols-2">
        <div>
          <h2 className="font-semibold">4. Events</h2>
          <EventList
            events={events.data?.events}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </div>
        <div>
          <h2 className="font-semibold">5. Journey</h2>
          <EventDetail event={selected.data?.event} onChanged={refreshAll} />
        </div>
      </div>

      <div className="mt-6">
        <Scenarios />
      </div>
    </div>
  );
}
