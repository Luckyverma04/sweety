import { buttonClass } from '../components/buttonClass.js';
import { useFilters } from './useFilters.js';

const INPUT = 'h-11 rounded-xl border-[1.5px] border-line-strong bg-surface px-3 text-ink';

// The first and the last day, kept in the address. A button sends them, because a date is not
// whole while it is typed. from and to are what the server used.
export default function JourneyDates({ from, to }) {
  const { params, setAll } = useFilters();

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setAll({ from: form.get('from'), to: form.get('to') });
  }

  return (
    <form className="mb-5 flex flex-wrap items-end gap-3" onSubmit={handleSubmit}>
      {[
        ['from', 'First day', from],
        ['to', 'Last day', to],
      ].map(([name, label, used]) => {
        const value = params.get(name) ?? used ?? '';
        return (
          <label key={name} className="grid gap-1">
            <span className="text-ink-soft">{label}</span>
            {/* A new value from the address or the server replaces what the field holds. */}
            <input key={value} className={INPUT} type="date" name={name} defaultValue={value} />
          </label>
        );
      })}
      <button className={buttonClass('outline')} type="submit">
        Show
      </button>
    </form>
  );
}
