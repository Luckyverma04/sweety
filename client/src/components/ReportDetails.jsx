import { Download, Printer } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { formatRange, listDays } from '../dates.js';
import { downloadCsv } from '../downloadCsv.js';
import { noteExport } from '../usageEvents.js';
import { buttonClass } from './buttonClass.js';
import ChartMissing from './ChartMissing.jsx';
import Logbook from './Logbook.jsx';
import EmptyReport from './EmptyReport.jsx';
import Panel from './Panel.jsx';
import Skeleton, { SkeletonCharts } from './Skeleton.jsx';
import SlotBreakdown from './SlotBreakdown.jsx';
import WhenNear from './WhenNear.jsx';

const RANGE_LABEL =
  'Chart of each day from its lowest to its highest reading, in mg/dl. The table below has the readings.';

// Recharts is bigger than the rest of the app, so it loads with the first chart and not before.
const RangeChart = lazy(() => import('./RangeChart.jsx').catch(() => ({ default: ChartMissing })));
const SlotCharts = lazy(() => import('./SlotCharts.jsx').catch(() => ({ default: ChartMissing })));

// note is a second line under the number.
function ReportNumber({ label, value, unit, note, isMain }) {
  return (
    <div
      className={`tile p-3 sm:p-4 print:p-0 ${isMain ? 'col-span-3 bg-linear-to-br! from-accent-soft to-surface lg:col-span-1' : ''}`}
    >
      <dt className="text-ink-soft">{label}</dt>
      <dd
        className={`flex gap-x-1 ${isMain ? 'items-baseline' : 'flex-col sm:flex-row sm:items-baseline'}`}
      >
        <strong
          className={`font-bold tracking-[-0.03em] ${isMain ? 'text-5xl sm:text-6xl' : 'text-3xl sm:text-5xl'} print:text-2xl`}
        >
          {value}
        </strong>
        {unit && <span className="text-ink-soft">{unit}</span>}
      </dd>
      {note && <dd className="text-sm text-ink-soft">{note}</dd>}
    </div>
  );
}

// Only for a report with readings. Without them, the highest, lowest and average are null. The
// average is the largest tile.
function ReportNumbers({ report }) {
  const { from, to, average, highest, lowest, count } = report;
  return (
    <dl className="grid grid-cols-3 gap-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-4 print:grid-cols-4">
      {/* The server has already rounded it. This only turns 110 into 110.0. */}
      <ReportNumber label="Average" value={average.toFixed(1)} unit="mg/dl" isMain />
      <ReportNumber label="Highest" value={highest} unit="mg/dl" />
      <ReportNumber label="Lowest" value={lowest} unit="mg/dl" />
      <ReportNumber label="Readings" value={count} note={`of ${listDays(from, to).length * 4} possible`} />
    </dl>
  );
}

function ReportButtons({ type, report, canSave }) {
  return (
    <div className="ml-auto flex gap-2">
      {canSave && (
        <button
          className={buttonClass('outline', 'bg-surface px-4')}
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
      <button className={buttonClass('outline', 'bg-surface px-4')} type="button" onClick={() => window.print()}>
        <Printer className="size-4" />
        Print
      </button>
    </div>
  );
}

// The chart of the days and the numbers by time of day. A single day has no chart.
function Overview({ type, from, to, readings }) {
  const hasChart = type !== 'daily';
  return (
    <div className={hasChart ? 'grid gap-4 lg:grid-cols-[1fr_25rem]' : 'grid'}>
      {/* The table has room on paper. A chart is as wide as the screen, so it stays off it. */}
      {hasChart && (
        <Panel title="Each day, lowest to highest" className="min-w-0 print:hidden">
          <WhenNear className="min-h-70" label={RANGE_LABEL}>
            <Suspense fallback={<Skeleton className="h-70" />}>
              <RangeChart from={from} to={to} readings={readings} label={RANGE_LABEL} />
            </Suspense>
          </WhenNear>
        </Panel>
      )}
      <Panel title="By time of day, in mg/dl" className="print:[&>div]:mb-0">
        {/* On paper it is one line of 4, so that the table starts on the first page. */}
        <SlotBreakdown
          readings={readings}
          className={`print:grid print:grid-cols-4 print:gap-x-3 print:text-xs ${hasChart ? '' : 'grid gap-x-6 sm:grid-cols-2'}`}
        />
      </Panel>
    </div>
  );
}

// dateNav stands in one row with the buttons of the report. It is there before the report is, so
// that changing the date never takes the focus away; children fill the place of the report then.
export default function ReportDetails({ type, report, canSave = true, dateNav, children }) {
  return (
    <div className="grid gap-4 print:gap-1">
      {/* The choice above and the date field already show the days, so the heading is for screen
          readers and paper. */}
      {report && (
        <h2 className="sr-only text-xl font-bold print:not-sr-only">
          {formatRange(report.from, report.to)}
        </h2>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        {dateNav}
        {report?.count > 0 && <ReportButtons type={type} report={report} canSave={canSave} />}
      </div>
      {report ? <ReportBody type={type} report={report} /> : children}
    </div>
  );
}

function ReportBody({ type, report }) {
  const { from, to, count, readings } = report;
  if (count === 0) return <EmptyReport to={to} />;

  return (
    <>
      <ReportNumbers report={report} />
      <Overview type={type} from={from} to={to} readings={readings} />
      {type !== 'daily' && (
        <Panel title="Trend by time of day, in mg/dl" className="print:hidden">
          <Suspense fallback={<SkeletonCharts />}>
            <SlotCharts from={from} to={to} readings={readings} />
          </Suspense>
        </Panel>
      )}
      <Panel title="Readings by slot, in mg/dl">
        <Logbook caption="Readings by slot, in mg/dl" readings={readings} />
      </Panel>
    </>
  );
}
