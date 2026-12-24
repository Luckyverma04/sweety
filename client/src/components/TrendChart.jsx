import { Bar, CartesianGrid, ComposedChart, Line, Tooltip, XAxis, YAxis } from 'recharts';
import { buildDays, getTicks } from '../chartData.js';
import { formatDay } from '../dates.js';
import { SLOTS } from '../slots.js';
import ChartTip from './ChartTip.jsx';

// The soft bar behind the dots goes from the day's lowest reading to its highest.
function getSpan(day) {
  const values = SLOTS.map((slot) => day[slot]).filter(Boolean);
  return values.length > 0 ? [Math.min(...values), Math.max(...values)] : null;
}

// Every reading is a dot above its day. A day without readings stays empty.
export default function TrendChart({ from, to, readings }) {
  const ticks = getTicks(readings);

  return (
    <ComposedChart
      responsive
      style={{ width: '100%', height: 270 }}
      margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
      data={buildDays(from, to, readings)}
      aria-label="Chart of every reading by day, in mg/dl. The table of readings has the same numbers."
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
        content={<ChartTip slots={SLOTS} />}
        cursor={{ fill: 'var(--color-quiet)' }}
        filterNull={false}
        isAnimationActive={false}
      />
      <Bar
        dataKey={getSpan}
        barSize={12}
        radius={6}
        fill="var(--color-accent-soft)"
        isAnimationActive={false}
      />
      {SLOTS.map((slot) => (
        <Line
          key={slot}
          dataKey={slot}
          stroke="none"
          // The ring keeps two close readings apart.
          dot={{
            r: 5,
            fill: 'var(--color-chart)',
            stroke: 'var(--color-surface)',
            strokeWidth: 1.5,
          }}
          activeDot={{ r: 6, fill: 'var(--color-chart)', stroke: 'var(--color-surface)' }}
          isAnimationActive={false}
        />
      ))}
    </ComposedChart>
  );
}
