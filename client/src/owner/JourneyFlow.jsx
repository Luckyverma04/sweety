import Box from './Box.jsx';
import { describeDetail } from './eventWords.js';
import { countOf, NOT_OBSERVED } from './journeyWords.js';

const WIDTH = 340;
const ROW = 36;
// Where the lines start and end. The names stand outside of them.
const LEFT = 136;
const RIGHT = 204;

const unique = (values) => [...new Set(values)];

// The pages left on the left, the pages gone to on the right, and a line for each way between them,
// thicker when it was taken more often. The list beside it says the same, so the drawing is hidden
// from a screen reader.
function Drawing({ flow }) {
  const starts = unique(flow.map((move) => move.from));
  const ends = unique(flow.map((move) => move.to));
  const most = Math.max(...flow.map((move) => move.times));
  const height = Math.max(starts.length, ends.length) * ROW;
  const middle = (list, page) => (list.indexOf(page) + 0.5) * ROW;
  const names = (list, x, anchor) =>
    list.map((page) => (
      <text
        key={page}
        x={x}
        y={middle(list, page)}
        textAnchor={anchor}
        dominantBaseline="central"
        fill="currentColor"
        fontSize="12"
      >
        {describeDetail(page)}
      </text>
    ));
  return (
    <svg className="w-full max-w-md" viewBox={`0 0 ${WIDTH} ${height}`} aria-hidden="true">
      {flow.map(({ from, to, times }) => {
        const [y1, y2] = [middle(starts, from), middle(ends, to)];
        const half = (LEFT + RIGHT) / 2;
        return (
          <path
            key={`${from} ${to}`}
            d={`M${LEFT} ${y1}C${half} ${y1} ${half} ${y2} ${RIGHT} ${y2}`}
            fill="none"
            stroke="var(--color-chart)"
            strokeOpacity="0.6"
            strokeWidth={1.5 + (8 * times) / most}
          />
        );
      })}
      {names(starts, LEFT - 6, 'end')}
      {names(ends, RIGHT + 6, 'start')}
    </svg>
  );
}

export default function JourneyFlow({ flow }) {
  return (
    <Box title="From page to page" className="mb-5">
      {flow.length === 0 ? (
        <p className="text-ink-soft">{NOT_OBSERVED}</p>
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-2">
          <Drawing flow={flow} />
          <ul className="divide-y divide-line" aria-label="Ways between pages">
            {flow.map(({ from, to, times }) => (
              <li key={`${from} ${to}`} className="flex flex-wrap justify-between gap-x-4 py-1.5">
                <span>
                  {describeDetail(from)} <span aria-hidden="true">→</span>
                  <span className="sr-only">to</span> {describeDetail(to)}
                </span>
                <span className="text-ink-soft tabular-nums">{countOf(times, 'time')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Box>
  );
}
