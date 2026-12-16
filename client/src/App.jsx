import { useEffect, useState } from 'react';
import { getHealth } from './api/health.js';

export default function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    getHealth().then(setHealth).catch((err) => setError(err.message));
  }, []);

  return (
    <main className="mx-auto max-w-xl p-8 font-sans">
      <h1 className="text-2xl font-bold">Boomerang</h1>
      <p className="mt-1 text-slate-600">Failed events come back. Duplicates don&apos;t.</p>

      <section className="mt-6 border-t pt-4">
        <h2 className="font-semibold">Backend connection</h2>
        {!health && !error && <p className="mt-2">Connecting to server…</p>}
        {error && <p className="mt-2 text-red-700">Connection lost: {error}</p>}
        {health && (
          <p className="mt-2 text-green-700">
            Connected. Status {health.status}, database {health.db}.
          </p>
        )}
      </section>
    </main>
  );
}
