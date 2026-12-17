import { useHashRoute } from './hooks/useHashRoute.js';
import { usePolling } from './hooks/usePolling.js';
import { getHealth } from './api/health.js';
import { apiMisconfigured } from './api/client.js';

import TopNav from './components/TopNav.jsx';
import RelayPage from './pages/RelayPage.jsx';
import ProofPage from './pages/ProofPage.jsx';
import HowItWorks from './pages/HowItWorks.jsx';
import AboutPage from './pages/AboutPage.jsx';

const Banner = ({ children }) => (
  <p role="alert" className="mx-auto mt-4 max-w-[1240px] rounded-lg border-l-4 px-4 py-2 text-[14px]" style={{ borderColor: '#c62828', background: '#fdeceb', color: '#c62828' }}>
    {children}
  </p>
);

export default function App() {
  const [route, navigate] = useHashRoute();
  const health = usePolling(getHealth, 3000);
  const connected = !health.stale;

  return (
    <>
      <TopNav route={route} onNavigate={navigate} connected={connected} />
      {apiMisconfigured && <Banner>This build has no API address. Rebuild it with VITE_API_URL set.</Banner>}
      {!connected && !apiMisconfigured && <Banner>Connection lost. Nothing updates until the API is reachable again.</Banner>}
      <main>
        {route === 'how' && <HowItWorks onNavigate={navigate} />}
        {route === 'relay' && <RelayPage />}
        {route === 'proof' && <ProofPage />}
        {route === 'about' && <AboutPage />}
      </main>
    </>
  );
}
