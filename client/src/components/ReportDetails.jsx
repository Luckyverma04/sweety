import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { formatDate, formatRange } from '../formatDate.js';
import { SLOT_LABELS } from '../slots.js';
import ReportCard from './ReportCard.jsx';

// The report is still useful without its chart, so a chart file that does not arrive must not
// empty the page. The browser asks for the file again only after a refresh.
function ChartMissing() {
  return (
    <p className="message message-error" role="alert">
      The chart could not be loaded. Refresh the page to try again.
    </p>
  );
}

// Recharts is bigger than the rest of the app, so it loads with the first chart and not before.
const ReadingsChart = lazy(() =>
  import('./ReadingsChart.jsx').catch(() => ({ default: ChartMissing }))
);

async function loadReport(type, date) {
  const { report } = await api(`/api/reports/${type}?date=${encodeURIComponent(date)}`);
  // Only the daily report brings its own readings. An empty month has none to ask for.
  if (type === 'daily' || report.count === 0) return report;
  const { readings } = await api(`/api/readings?from=${report.from}&to=${report.to}`);
  return { ...report, readings };
}

// Only for a report with readings. Without them, the highest, lowest and average are null.
function ReportNumbers({ report }) {
  return (
    <dl className="cards">
      <ReportCard label="Highest" value={report.highest} unit="mg/dl" />
      <ReportCard label="Lowest" value={report.lowest} unit="mg/dl" />
      {/* The server has already rounded it. This only turns 110 into 110.0. */}
      <ReportCard label="Average" value={report.average.toFixed(1)} unit="mg/dl" />
      <ReportCard label="Readings" value={report.count} />
    </dl>
  );
}

function EmptyReport({ to }) {
  return (
    <>
      <p>No readings for this period yet.</p>
      {/* The last day of the period. For Monthly, the selected date would be a month too late. */}
      <Link to={`/readings?date=${to}`}>Add a reading for {formatDate(to)}</Link>
    </>
  );
}

// One report. A new type or date needs a new one, so its parent gives it a new key.
export default function ReportDetails({ type, covers, date, onRetry }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    // In development React asks twice. Only the second answer counts, so an error from one
    // request never shows above the report from the other.
    let isCurrent = true;
    loadReport(type, date)
      .then((loaded) => isCurrent && setReport(loaded))
      .catch((failure) => isCurrent && setError(failure));
    return () => {
      isCurrent = false;
    };
  }, [type, date]);

  return (
    <section className="panel report">
      {!report && !error && <p>Loading…</p>}
      {error && (
        <p className="message message-error" role="alert">
          {error.message}
        </p>
      )}
      {/* When the date is wrong, trying again cannot help. */}
      {error && !error.field && (
        <button className="button" type="button" onClick={onRetry}>
          Try again
        </button>
      )}
      {report && (
        <>
          <h2>{formatRange(report.from, report.to)}</h2>
          <p className="covers">{covers}</p>
          {report.count > 0 ? <ReportNumbers report={report} /> : <EmptyReport to={report.to} />}
          {type !== 'daily' && report.count > 0 && (
            <Suspense fallback={<p>Loading…</p>}>
              <ReadingsChart report={report} />
            </Suspense>
          )}
          {/* A month has its readings in the chart. Only the daily report lists them. */}
          {type === 'daily' && report.readings.length > 0 && (
            <>
              <h3>Readings by slot</h3>
              <ul>
                {report.readings.map(({ id, slot, value }) => (
                  <li key={id}>
                    <span className="slot-text">{SLOT_LABELS[slot]}</span>
                    <span>
                      <strong>{value}</strong> mg/dl
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
