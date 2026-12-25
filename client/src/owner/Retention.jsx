import { formatDay } from '../dates.js';

// A tint as an extra: the number in the cell says it all.
function tint(active, people) {
  return { background: `color-mix(in srgb, var(--color-chart) ${Math.round((30 * active) / people)}%, transparent)` };
}

export default function Retention({ groups }) {
  if (groups.length === 0) return <p className="text-ink-soft">Needs at least one week of data.</p>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Who comes back">
      <table className="w-full min-w-150 text-left tabular-nums">
        <thead>
          <tr>
            <th className="py-1 pr-3 font-normal text-ink-soft">Joined in the week of</th>
            <th className="py-1 pr-3 font-normal text-ink-soft">People</th>
            {groups[0].weeks.map((active, week) => (
              <th key={week} className="px-2 py-1 font-normal text-ink-soft">
                Week {week + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map(({ week, people, weeks }) => (
            <tr key={week} className="border-t border-line">
              <th className="py-2 pr-3 font-normal" scope="row">
                {formatDay(week)}
              </th>
              <td className="py-2 pr-3">{people}</td>
              {weeks.map((active, index) => (
                <td
                  key={index}
                  className="px-2 py-2"
                  style={active === null ? undefined : tint(active, people)}
                >
                  {active === null ? '–' : active}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
