import TransitMap from '../components/TransitMap.jsx';
import JourneyHeader from '../components/JourneyHeader.jsx';
import ProofPanel from '../components/ProofPanel.jsx';
import EventTable from '../components/EventTable.jsx';
import JourneyTimeline from '../components/JourneyTimeline.jsx';
import { INK, SLATE, RULE } from '../theme.js';

/**
 * The main working screen: what happened to one event, and what it cost.
 *
 * The map sits beside the financial evidence rather than above it, because
 * the evidence is the claim and the map is the explanation of the claim.
 */
export default function EventExplorer({
  events,
  event,
  ledgerRow,
  settings,
  selectedId,
  onSelect,
  stale,
  loading,
  onChanged,
}) {
  const attempts = event?.attempts ?? [];
  const retries = attempts.filter((a) => a.outcome === 'retrying').length;
  const empty = !loading && (events?.length ?? 0) === 0;

  if (empty) {
    return (
      <div className="px-5 py-16 text-center">
        <h1 className="m-0 text-[26px] font-bold" style={{ color: INK }}>
          No journeys yet
        </h1>
        <p className="m-0 mx-auto mt-2 max-w-[44ch] text-[15px]" style={{ color: SLATE }}>
          Nothing has been sent through Boomerang. Open the Simulation Lab to send a payment and
          watch it travel.
        </p>
      </div>
    );
  }

  return (
    <div className="px-5 py-8 md:px-10">
      <p className="eyebrow m-0 mb-4">Event Explorer</p>

      <JourneyHeader event={event} ledgerRow={ledgerRow} retries={retries} />

      {/* The map gets the full measure. Squeezed into a half column its
          1000 unit viewBox scaled to 43%, which turned a 10px route into a
          hairline and 16px station names into 7px. */}
      <div className="rule-heavy mt-7 pt-7">
        <TransitMap event={event} attempts={attempts} settings={settings ?? {}} stale={stale} />
      </div>

      <div className="rule-mid mt-8 grid gap-x-10 gap-y-8 pt-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <ProofPanel row={ledgerRow} />
        </div>

        <section className="min-w-0 lg:border-l lg:pl-10" style={{ borderColor: RULE }}>
          <p className="eyebrow m-0">Attempt history</p>
          <h2 className="display m-0 mt-2 text-[30px]" style={{ color: INK }}>
            Journey{' '}
            <span style={{ color: SLATE }}>
              ({attempts.length} {attempts.length === 1 ? 'attempt' : 'attempts'})
            </span>
          </h2>
          {event ? (
            <JourneyTimeline attempts={attempts} event={event} onChanged={onChanged} />
          ) : (
            <p className="mt-3 text-[14px]" style={{ color: SLATE }}>
              Select an event to see every delivery attempt it made.
            </p>
          )}
        </section>
      </div>

      <section className="rule-mid mt-8 min-w-0 pt-7">
        <p className="eyebrow m-0">Stored events</p>
        <h2 className="display m-0 mt-2 text-[30px]" style={{ color: INK }}>
          Events
        </h2>
        <p className="m-0 mt-1 text-[14px]" style={{ color: SLATE }}>
          Latest first. Select an event to view its journey and details.
        </p>
        <EventTable events={events} selectedId={selectedId} onSelect={onSelect} />
      </section>
    </div>
  );
}
