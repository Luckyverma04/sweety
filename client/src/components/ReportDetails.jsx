import { Download, Printer } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, formatRange } from '../dates.js';
import { downloadCsv } from '../downloadCsv.js';
import { noteExport } from '../usageEvents.js';
import { buttonClass } from './buttonClass.js';
import ChartMissing from './ChartMissing.jsx';
import Logbook from './Logbook.jsx';
import Panel from './Panel.jsx';
import { SkeletonCharts } from './Skeleton.jsx';
import SlotOutlines from './sky/SlotOutlines.jsx';

// Recharts is bigger than the rest of the app, so it loads with the first chart and not before.
const SlotCharts = lazy(() => import('./SlotCharts.jsx').catch(() => ({ default: ChartMissing })));

function ReportNumber({ label, value, unit }) {
  return (
    <div className="bg-surface p-4 sm:p-6">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
        <strong className="text-4xl leading-tight font-semibold tracking-[-0.03em] sm:text-5xl lg:text-6xl">
          {value}
        </strong>
        {unit && <span className="text-ink-soft">{unit}</span>}
      </dd>
    </div>
  );
}

// Only for a report with readings. Without them, the highest, lowest and average are null.
function ReportNumbers({ report }) {
  return (
    // The lines between the numbers are the background, seen through gaps of 1 pixel.
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line shadow-card lg:grid-cols-4">
      <ReportNumber label="Highest" value={report.highest} unit="mg/dl" />
      <ReportNumber label="Lowest" value={report.lowest} unit="mg/dl" />
      {/* The server has already rounded it. This only turns 110 into 110.0. */}
      <ReportNumber label="Average" value={report.average.toFixed(1)} unit="mg/dl" />
      <ReportNumber label="Readings" value={report.count} />
    </dl>
  );
}

function ReportButtons({ type, report, canSave }) {
  return (
    <div className="flex gap-2 print:hidden">
      {canSave && (
        <button
          className={buttonClass('outline')}
          type="button"
          onClick={() => {
            downloadCsv(report);
            noteExport(type);
          }}
        >
          <Download className="size-4" />
          Save as CSV
        </button>
      )}
      <button className={buttonClass('outline')} type="button" onClick={() => window.print()}>
        <Printer className="size-4" />
        Print
      </button>
    </div>
  );
}

function EmptyReport({ to }) {
  return (
    <section className="rounded-card border border-line bg-surface px-4 py-10 text-center shadow-card">
      <SlotOutlines className="mx-auto max-w-216" />
      <p className="mt-8 mb-5 text-lg">No readings for this period yet.</p>
      {/* The last day of the period. For Monthly, the selected date would be a month too late. */}
      {/* On the narrowest phones the words need 2 lines. */}
      <Link
        className={buttonClass('primary', 'h-auto! min-h-11 px-4 py-2 whitespace-normal!')}
        to={`/readings?date=${to}`}
      >
        Add a reading for {formatDate(to)}
      </Link>
    </section>
  );
}

export default function ReportDetails({ type, covers, report, canSave = true }) {
  const { from, to, count, readings } = report;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[1.375rem] leading-8 font-semibold">{formatRange(from, to)}</h2>
          <p className="text-ink-soft">{covers}</p>
        </div>
        {count > 0 && <ReportButtons type={type} report={report} canSave={canSave} />}
      </div>
      {count === 0 ? (
        <EmptyReport to={to} />
      ) : (
        <>
          <ReportNumbers report={report} />
          {/* The table has room on paper. The charts are as wide as the screen, so they stay off it. */}
          {type !== 'daily' && (
            <Panel title="Readings by day, in mg/dl" className="print:hidden">
              <Suspense fallback={<SkeletonCharts />}>
                <SlotCharts from={from} to={to} readings={readings} />
              </Suspense>
            </Panel>
          )}
          <Panel title="Readings by slot, in mg/dl">
            <Logbook caption="Readings by slot, in mg/dl" readings={readings} />
          </Panel>
        </>
      )}
    </div>
  );
}
