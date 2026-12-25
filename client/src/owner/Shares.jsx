// A percentage of a few people says more than is known, so it needs this many.
const ENOUGH = 20;

// "2 of 3", and with many "14 of 40, 35 %".
function describeShare(count, of) {
  const words = `${count} of ${of}`;
  return of >= ENOUGH ? `${words}, ${Math.round((100 * count) / of)} %` : words;
}

// Names with a bar each, which shows the part of a whole. The words beside it say the same, so
// the bar is hidden from a screen reader. rows is a list of { name, count, of, about }.
export default function Shares({ rows }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map(({ name, count, of, about = describeShare(count, of) }) => (
        <li key={name} className="py-2">
          <span className="flex flex-wrap justify-between gap-x-4">
            <span>{name}</span>
            <span className="text-ink-soft tabular-nums">{about}</span>
          </span>
          <span className="mt-1 block h-2 overflow-hidden rounded-full bg-quiet" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-chart"
              style={{ width: `${of > 0 ? (100 * count) / of : 0}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
