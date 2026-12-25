import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { buildDays, getTicks } from '../chartData.js';
import { formatDay } from '../dates.js';
import { SLOT_ICONS, SLOT_LABELS, SLOTS } from '../slots.js';
import ChartTip from './ChartTip.jsx';
import WhenNear from './WhenNear.jsx';

// The text alternative of a chart, also while the chart is not drawn yet.
function describeChart(slot) {
  return `Chart of the ${SLOT_LABELS[slot]} readings by day, in mg/dl. The table below has the same numbers.`;
}

function SlotChart({ slot, days, ticks }) {
  return (
    <LineChart
      responsive
      style={{ width: '100%', height: 190 }}
      margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
      data={days}
      aria-label={describeChart(slot)}
    >
      <CartesianGrid vertical={false} stroke="var(--color-line)" />
      <XAxis
        dataKey="date"
        tickFormatter={formatDay}
        interval="equidistantPreserveStart"
        minTickGap={16}
        tickMargin={8}
        padding={{ left: 8, right: 8 }}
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
      {/* filterNull hides the tip on a day without a reading. It should say so instead. */}
      <Tooltip
        content={<ChartTip slots={[slot]} />}
        cursor={{ stroke: 'var(--color-line-strong)' }}
        filterNull={false}
        isAnimationActive={false}
      />
      {/* The dots show a reading that has no neighbour to draw a line to. */}
      <Line
        dataKey={slot}
        stroke="var(--color-chart)"
        strokeWidth={2}
        dot={{ r: 2.5, fill: 'var(--color-chart)' }}
        isAnimationActive={false}
      />
    </LineChart>
  );
}

// One chart for each slot. In one chart, the lines after breakfast, lunch and dinner would cover
// each other. All 4 have the same scale, so the same height always means the same value.
export default function SlotCharts({ from, to, readings }) {
  const days = buildDays(from, to, readings);
  const ticks = getTicks(readings);

  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
      {SLOTS.map((slot) => {
        const Icon = SLOT_ICONS[slot];
        return (
          <figure key={slot} className="min-w-0">
            <figcaption className="mb-3 flex items-center gap-2 font-semibold">
              <Icon className="size-5 text-accent" aria-hidden="true" />
              {SLOT_LABELS[slot]}
            </figcaption>
            {readings.some((reading) => reading.slot === slot) ? (
              // As high as the chart, so nothing moves when it is drawn.
              <WhenNear className="h-47.5" label={describeChart(slot)}>
                <SlotChart slot={slot} days={days} ticks={ticks} />
              </WhenNear>
            ) : (
              <p className="text-ink-soft">No readings.</p>
            )}
          </figure>
        );
      })}
    </div>
  );
}
