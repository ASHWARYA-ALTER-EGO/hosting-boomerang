import { useHashRoute } from './hooks/useHashRoute.js';
import { useCollapsed } from './hooks/useCollapsed.js';
import { usePolling } from './hooks/usePolling.js';
import { getHealth } from './api/health.js';
import { apiMisconfigured } from './api/client.js';

import TopBar from './components/TopBar.jsx';
import Sidebar from './components/Sidebar.jsx';
import RelayPage from './pages/RelayPage.jsx';
import ProofPage from './pages/ProofPage.jsx';
import HowItWorks from './pages/HowItWorks.jsx';
import AboutPage from './pages/AboutPage.jsx';
import { BAD } from './theme.js';

export default function App() {
  const [route, navigate] = useHashRoute();
  const [collapsed, toggleCollapsed] = useCollapsed();

  // The only app-wide poll: is the API reachable. Each page polls its own data.
  const health = usePolling(getHealth, 3000);
  const connected = !health.stale;
  const connecting = health.loading && !health.data;

  return (
    <div className="min-h-screen">
      <TopBar connected={connected} loading={connecting} />

      <div className="relative flex flex-col md:flex-row">
        <Sidebar
          route={route}
          onNavigate={navigate}
          connected={connected}
          loading={connecting}
          collapsed={collapsed}
          onToggle={toggleCollapsed}
        />

        <main className="min-w-0 flex-1">
          {apiMisconfigured && (
            <p role="alert" className="m-5 mb-0 border-l-4 px-3 py-2 text-[14px]" style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}>
              This build has no API address. It was built without VITE_API_URL, which is read when the site is built, not when it is
              served. Rebuild with that variable set.
            </p>
          )}

          {!connected && !apiMisconfigured && (
            <p role="alert" className="m-5 mb-0 border-l-4 px-3 py-2 text-[14px]" style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}>
              Connection lost. Nothing is updating until the API is reachable again.
            </p>
          )}

          {route === 'how' && <HowItWorks onNavigate={navigate} />}
          {route === 'relay' && <RelayPage />}
          {route === 'proof' && <ProofPage />}
          {route === 'about' && <AboutPage />}
        </main>
      </div>
    </div>
  );
}
