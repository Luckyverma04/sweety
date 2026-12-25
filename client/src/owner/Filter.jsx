import { useFilters } from './useFilters.js';

// options is a list of [value, words]. The first one is chosen when the address says nothing.
export function Filter({ label, name, options }) {
  const { params, set } = useFilters();
  const first = options[0][0];
  return (
    <select
      className="h-11 rounded-xl border-[1.5px] border-line-strong bg-surface px-3 text-ink"
      aria-label={label}
      value={params.get(name) ?? first}
      onChange={(event) => set(name, event.target.value === first ? '' : event.target.value)}
    >
      {options.map(([value, words]) => (
        <option key={value} value={value}>
          {words}
        </option>
      ))}
    </select>
  );
}

export function PeriodFilter() {
  return (
    <Filter
      label="Period"
      name="days"
      options={[
        ['30', 'Last 30 days'],
        ['7', 'Last 7 days'],
        ['90', 'Last 90 days'],
      ]}
    />
  );
}
