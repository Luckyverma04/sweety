import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDay } from '../dates.js';

// One bar for each day, its series stacked, so that it stays wide enough to see with 90 days on a
// phone. The same numbers are a table under it. The last day is today, which is
// not over, so its bar is lighter. series is a list of { key, label, fill }.
export default function DayChart({ label, rows, series }) {
  const last = rows.length - 1;
  const bars = rows.map((row, index) => {
    const shown = { day: row.day };
    for (const { key } of series) shown[index === last ? `${key}Today` : key] = row[key];
    return shown;
  });

  return (
    <>
      <BarChart
        responsive
        style={{ width: '100%', height: 200 }}
        data={bars}
        margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
        aria-label={`${label}. The table below has the same numbers.`}
      >
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis
          dataKey="day"
          tickFormatter={formatDay}
          interval="preserveStartEnd"
          minTickGap={24}
          stroke="var(--color-ink-soft)"
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          allowDecimals={false}
          width={36}
          stroke="var(--color-ink-soft)"
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          labelFormatter={formatDay}
          cursor={{ fill: 'var(--color-quiet)' }}
          contentStyle={{
            background: 'var(--color-raised)',
            borderColor: 'var(--color-line)',
            // Long names wrap, or the tooltip reaches past the edge of a phone.
            maxWidth: '14rem',
            whiteSpace: 'normal',
          }}
          // The colour of a bar is too light for text in the light theme.
          itemStyle={{ color: 'var(--color-ink)' }}
          isAnimationActive={false}
        />
        {series.flatMap(({ key, label: name, fill = 'var(--color-chart)' }) => [
          <Bar key={key} dataKey={key} name={name} stackId="day" fill={fill} isAnimationActive={false} />,
          <Bar
            key={`${key}Today`}
            dataKey={`${key}Today`}
            name={`${name}, today so far`}
            stackId="day"
            fill={fill}
            fillOpacity={0.45}
            isAnimationActive={false}
          />,
        ])}
      </BarChart>
      <details className="mt-2">
        <summary className="flex min-h-11 cursor-pointer items-center text-accent">
          Show as a table
        </summary>
        <div className="max-h-64 overflow-auto" tabIndex={0} role="region" aria-label={label}>
          <table className="w-full text-left tabular-nums">
            <thead>
              <tr>
                <th className="py-1 font-normal text-ink-soft">Day</th>
                {series.map(({ key, label: name }) => (
                  <th key={key} className="py-1 font-normal text-ink-soft">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.day} className="border-t border-line">
                  <td className="py-1">{formatDay(row.day)}</td>
                  {series.map(({ key }) => (
                    <td key={key} className="py-1">
                      {row[key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
