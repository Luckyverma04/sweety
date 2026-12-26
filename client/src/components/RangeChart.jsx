import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  Rectangle,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildRanges, getTicks } from '../chartData.js';
import { formatDay } from '../dates.js';

function RangeTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const day = payload[0].payload;

  return (
    <div className="rounded-xl border border-line bg-raised px-3 py-2 shadow-float" role="status">
      <p className="font-semibold">{formatDay(day.date)}</p>
      {day.range ? (
        [
          ['Highest', day.highest],
          ['Average', day.average.toFixed(1)],
          ['Lowest', day.lowest],
        ].map(([label, value]) => (
          <p key={label} className="flex justify-between gap-6">
            <span className="text-ink-soft">{label}</span>
            {value} mg/dl
          </p>
        ))
      ) : (
        <p className="text-ink-soft">No reading</p>
      )}
    </div>
  );
}

// A bar that is lower than it is wide looks like a stray mark. The dot alone says it better.
function RangeBar(props) {
  return props.height < props.width ? null : <Rectangle {...props} />;
}

// One bar for each day, from its lowest reading to its highest, with a dot at the average. A day
// without readings has no bar. The arrow keys move the tip from day to day.
export default function RangeChart({ from, to, readings, label, height = 240 }) {
  const ticks = getTicks(readings);

  return (
    <>
      <ComposedChart
        responsive
        style={{ width: '100%', height }}
        margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
        data={buildRanges(from, to, readings)}
        aria-label={label}
      >
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis
          dataKey="date"
          tickFormatter={formatDay}
          interval="equidistantPreserveStart"
          minTickGap={12}
          tickMargin={8}
          stroke="var(--color-ink-soft)"
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          domain={[ticks[0], ticks.at(-1)]}
          ticks={ticks}
          interval={0}
          width={40}
          stroke="var(--color-ink-soft)"
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          content={<RangeTip />}
          cursor={{ fill: 'var(--color-quiet)' }}
          filterNull={false}
          isAnimationActive={false}
        />
        {/* A day with one reading, or with readings close together, has only its dot. */}
        <Bar
          shape={<RangeBar />}
          dataKey="range"
          maxBarSize={14}
          radius={7}
          fill="var(--color-chart-soft)"
          isAnimationActive={false}
        />
        <Line
          dataKey="average"
          stroke="none"
          dot={{ r: 4, fill: 'var(--color-chart)', stroke: 'var(--color-surface)' }}
          activeDot={{ r: 6, fill: 'var(--color-chart)', stroke: 'var(--color-surface)' }}
          isAnimationActive={false}
        />
      </ComposedChart>
      {/* What the colours and shapes mean, also for someone who cannot tell them apart. */}
      <p className="mt-2 flex flex-wrap gap-x-5 text-sm text-ink-soft">
        <span className="flex items-center gap-2">
          <span className="keep-fill h-4 w-2 rounded-full bg-chart-soft" aria-hidden="true" />
          Bar: lowest to highest
        </span>
        <span className="flex items-center gap-2">
          <span className="keep-fill size-2 rounded-full bg-chart" aria-hidden="true" />
          Dot: average
        </span>
        <span>Values in mg/dl</span>
      </p>
    </>
  );
}
