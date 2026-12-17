import { useCallback, useState } from 'react';

import SendPanel from '../components/relay/SendPanel.jsx';
import RelayMap from '../components/relay/RelayMap.jsx';
import DestinationPanel from '../components/relay/DestinationPanel.jsx';
import ActivityTabs from '../components/relay/ActivityTabs.jsx';
import EndpointCard from '../components/relay/EndpointCard.jsx';
import Icon from '../components/Icons.jsx';
import { useHook } from '../hooks/useHook.js';
import { useFlights } from '../hooks/useFlights.js';
import { useOrientation } from '../hooks/useOrientation.js';
import { usePolling } from '../hooks/usePolling.js';
import { listEvents } from '../api/relay.js';
import { liveStatus } from '../map/liveStatus.js';

const SLATE = '#56636c';

export default function RelayPage() {
  const { status, hook, error, update, startOver, retry } = useHook();

  if (status === 'loading') return <p className="px-5 py-10 md:px-8" style={{ color: SLATE }}>Setting up your private endpoint…</p>;

  if (status === 'error') {
    return (
      <div className="px-5 py-10 md:px-8">
        <p role="alert" className="m-0 border-l-4 px-4 py-2 text-[14px]" style={{ borderColor: '#c62828', background: '#fdeceb', color: '#c62828' }}>Could not create your endpoint: {error}</p>
        <button onClick={retry} className="mt-4 min-h-11 px-5 font-bold text-white" style={{ background: '#087f78' }}>Try again</button>
      </div>
    );
  }

  return <Workspace key={hook.token} hook={hook} update={update} startOver={startOver} />;
}

function Workspace({ hook, update, startOver }) {
  const orientation = useOrientation();
  const [selectedId, setSelectedId] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [tab, setTab] = useState('details');

  const fetchEvents = useCallback(() => listEvents(hook.token), [hook.token]);
  const events = usePolling(fetchEvents, 1000);
  const list = events.data?.events ?? [];
  const flights = useFlights(events.data?.events);

  const pickEvent = (id) => {
    setSelectedNode(null);
    setSelectedId(id);
    setTab('details');
  };
  const pickNode = (id) => {
    setSelectedId(null);
    setSelectedNode(id);
    setTab('details');
  };

  // After something is sent, refresh the map and follow the newest event.
  const onSent = async (id) => {
    pickEvent(id);
    await events.refresh();
  };

  return (
    <div className="mx-auto max-w-[1240px] px-5 py-6 md:px-8 md:py-8">
      <h1 className="display m-0 text-[clamp(2.2rem,5vw,3.6rem)]">Live relay</h1>
      <p className="m-0 mt-2 max-w-[62ch] text-[16px]" style={{ color: SLATE }}>
        Send events, break the receiver, and watch Boomerang bring them back. Every request is real.
      </p>

      <section className="stage mt-5 grid gap-6 p-4 md:p-6 xl:grid-cols-[210px_minmax(0,1fr)_270px]" aria-label="Send, watch and deliver">
        <div>
          <p className="stage-step"><b>1</b> Send</p>
          <SendPanel token={hook.token} onSent={onSent} />
        </div>

        <div className="min-w-0">
          <p className="stage-step"><b>2</b> Watch</p>
          {list.length === 0 && (
            <p className="m-0 mb-3 border-l-4 px-3 py-2 text-[14px] leading-snug" style={{ borderColor: '#087f78', background: '#f1f9f8' }}>
              <strong>Start here.</strong> On the left, press <strong>Send 1 event</strong> to watch one travel, or <strong>Send 5 at once</strong> to see several move together. It can be a payment, an order, a signup or any JSON of your own.
            </p>
          )}
          <div className={orientation === 'vertical' ? 'mx-auto max-w-[420px]' : ''}>
            <RelayMap events={list} hook={hook} flights={flights} selectedId={selectedId} selectedNode={selectedNode} onSelectEvent={pickEvent} onSelectNode={pickNode} orientation={orientation} />
          </div>
          <p role="status" className="m-0 mt-2 px-3 py-2 text-[14.5px] font-semibold" style={{ background: '#f1f6f5' }}>{liveStatus(hook, list)}</p>
          <p className="m-0 mt-2 flex items-center gap-2 text-[13.5px] font-semibold" style={{ color: '#087f78' }}>
            <Icon name="eye" size={16} />
            {selectedId ? `Following ${selectedId}. Click another dot to switch.` : 'Tip: click any dot to follow that event.'}
          </p>
        </div>

        <div>
          <p className="stage-step"><b>3</b> Destination</p>
          <DestinationPanel hook={hook} onUpdate={update} onSent={onSent} />
        </div>
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <ActivityTabs token={hook.token} hook={hook} events={list} total={events.data?.total ?? 0} tab={tab} onTab={setTab} selectedId={selectedId} node={selectedNode} onSelect={pickEvent} onChanged={events.refresh} />
        <EndpointCard hook={hook} onStartOver={startOver} />
      </div>
    </div>
  );
}
