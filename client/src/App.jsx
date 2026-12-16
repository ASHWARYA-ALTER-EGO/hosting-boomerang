import { useCallback, useState } from 'react';

import { usePolling } from './hooks/usePolling.js';
import { useHashRoute } from './hooks/useHashRoute.js';
import { useCollapsed } from './hooks/useCollapsed.js';
import { listEvents, getEvent } from './api/events.js';
import { getSettings } from './api/settings.js';
import { getLedger } from './api/ledger.js';
import { getHealth } from './api/health.js';
import { apiMisconfigured } from './api/client.js';

import TopBar from './components/TopBar.jsx';
import Sidebar from './components/Sidebar.jsx';
import Overview from './pages/Overview.jsx';
import EventExplorer from './pages/EventExplorer.jsx';
import SimulationLab from './pages/SimulationLab.jsx';
import ProofRun from './components/ProofRun.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import { BAD, RULE } from './theme.js';

export default function App() {
  const [route, navigate] = useHashRoute();
  const [collapsed, toggleCollapsed] = useCollapsed();
  const [selectedId, setSelectedId] = useState(null);

  // One poll a second for each slice. Every page reads from these, so the
  // whole interface shows the same moment in time.
  const events = usePolling(() => listEvents({ limit: 25 }), 1000);
  const settings = usePolling(getSettings, 1000);
  const ledger = usePolling(getLedger, 1000);
  const health = usePolling(getHealth, 5000);

  const list = events.data?.events ?? [];

  // Nothing picked yet means "the newest one", derived rather than stored.
  // Writing a default into state during render would start a second render
  // and would fight the user the moment they chose something else.
  const activeId = selectedId ?? list[0]?.eventId ?? null;

  const fetchSelected = useCallback(
    () => (activeId ? getEvent(activeId) : Promise.resolve(null)),
    [activeId]
  );
  const selected = usePolling(fetchSelected, 1000, [activeId]);

  // Awaited, so a control can wait for fresh data before it reports success.
  const refreshAll = useCallback(async () => {
    await Promise.all([events.refresh(), settings.refresh(), ledger.refresh(), selected.refresh()]);
  }, [events, settings, ledger, selected]);

  const disconnected = events.stale && settings.stale;
  const connecting = events.loading && !events.data;
  const shown = selected.data?.event ?? null;

  const ledgerRow = ledger.data?.ledger?.find(
    (row) => row.type === (shown?.type ?? 'payment.completed')
  );

  return (
    <div className="min-h-screen">
      <TopBar connected={!disconnected} loading={connecting} />

      <div className="relative flex flex-col md:flex-row">
        <Sidebar
          route={route}
          onNavigate={navigate}
          connected={!disconnected}
          loading={connecting}
          collapsed={collapsed}
          onToggle={toggleCollapsed}
        />

        <main className="min-w-0 flex-1">
          {apiMisconfigured && (
            <p
              role="alert"
              className="m-5 mb-0 border-l-4 px-3 py-2 text-[14px]"
              style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}
            >
              This build has no API address. It was built without VITE_API_URL, which is read when
              the site is built, not when it is served. Rebuild with that variable set.
            </p>
          )}

          {disconnected && !apiMisconfigured && (
            <p
              role="alert"
              className="m-5 mb-0 border-l-4 px-3 py-2 text-[14px]"
              style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}
            >
              Connection lost. Showing the last data received; nothing is updating.
            </p>
          )}

          {connecting && (
            <p className="px-5 py-8 text-[15px]" style={{ color: RULE }}>
              Connecting to the backend…
            </p>
          )}

          {route === 'overview' && (
            <Overview
              ledger={ledger.data?.ledger}
              events={list}
              onNavigate={navigate}
              onChanged={refreshAll}
            />
          )}

          {route === 'explorer' && (
            <EventExplorer
              events={list}
              event={shown}
              ledgerRow={ledgerRow}
              settings={settings.data?.settings}
              selectedId={activeId}
              onSelect={setSelectedId}
              stale={disconnected}
              loading={connecting}
              onChanged={refreshAll}
            />
          )}

          {route === 'lab' && (
            <SimulationLab settings={settings.data?.settings} onChanged={refreshAll} />
          )}

          {route === 'proof' && (
            <div className="px-5 py-8 md:px-10">
              <ProofRun onFinished={refreshAll} />
            </div>
          )}

          {route === 'settings' && (
            <SettingsPage
              health={health.data}
              settings={settings.data?.settings}
              connected={!disconnected}
            />
          )}
        </main>
      </div>
    </div>
  );
}
