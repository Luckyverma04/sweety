import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDay } from '../formatDate.js';
import { SLOT_LABELS, SLOTS } from '../slots.js';

// One entry for each day from the 1st to the last day of the report, such as
// { date: '2026-10-15', after_lunch: 130 }. A slot without a reading stays out of its day,
// so the line has a gap there. Both month reports start on the 1st.
function buildDays(to, readings) {
  const days = [];
  for (let day = 1; day <= Number(to.slice(8)); day += 1) {
    days.push({ date: `${to.slice(0, 8)}${String(day).padStart(2, '0')}` });
  }
  for (const { date, slot, value } of readings) {
    days[Number(date.slice(8)) - 1][slot] = value;
  }
  return days;
}

// Round numbers from below the lowest reading to above the highest. All 4 charts use the same
// ones, so the same height always means the same value.
function getTicks(lowest, highest) {
  const step = highest - lowest > 150 ? 100 : 50;
  const ticks = [Math.floor((lowest - 10) / step) * step];
  while (ticks.at(-1) < highest + 10) ticks.push(ticks.at(-1) + step);
  return ticks;
}

function ChartTip({ active, label, payload }) {
  if (!active) return null;
  return (
    <p className="chart-tip" role="status">
      {payload[0].value ? <strong>{payload[0].value} mg/dl</strong> : 'No reading'}
      <br />
      {formatDay(label)}
    </p>
  );
}

function SlotChart({ slot, days, ticks }) {
  return (
    <LineChart
      responsive
      style={{ width: '100%', height: 170 }}
      margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
      data={days}
      aria-label={SLOT_LABELS[slot]}
    >
      <CartesianGrid vertical={false} stroke="var(--line)" />
      <XAxis
        dataKey="date"
        tickFormatter={formatDay}
        interval="equidistantPreserveStart"
        minTickGap={16}
        padding={{ left: 8, right: 8 }}
        stroke="var(--ink-soft)"
      />
      <YAxis
        domain={[ticks[0], ticks.at(-1)]}
        ticks={ticks}
        interval={0}
        width={36}
        stroke="var(--ink-soft)"
        axisLine={false}
        tickLine={false}
      />
      {/* filterNull hides the tip on a day without a reading. It should say so instead. */}
      <Tooltip content={<ChartTip />} filterNull={false} isAnimationActive={false} />
      {/* The dots show a reading that has no neighbour to draw a line to. */}
      <Line
        dataKey={slot}
        stroke="var(--chart)"
        strokeWidth={2}
        dot={{ r: 2.5, fill: 'var(--chart)' }}
        isAnimationActive={false}
      />
    </LineChart>
  );
}

export default function ReadingsChart({ report }) {
  const { to, highest, lowest, readings } = report;
  const days = buildDays(to, readings);
  const ticks = getTicks(lowest, highest);

  return (
    <>
      <h3>Readings by day, in mg/dl</h3>
      <div className="charts">
        {SLOTS.map((slot) => (
          <figure key={slot}>
            <figcaption>{SLOT_LABELS[slot]}</figcaption>
            {readings.some((reading) => reading.slot === slot) ? (
              <SlotChart slot={slot} days={days} ticks={ticks} />
            ) : (
              <p>No readings.</p>
            )}
          </figure>
        ))}
      </div>
      <details>
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Slot</th>
              <th scope="col">mg/dl</th>
            </tr>
          </thead>
          <tbody>
            {readings.map(({ id, date, slot, value }) => (
              <tr key={id}>
                <td>{formatDay(date)}</td>
                <td>{SLOT_LABELS[slot]}</td>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
