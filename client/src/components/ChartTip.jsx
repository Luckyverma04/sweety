import { formatDay } from '../dates.js';
import { SLOT_LABELS } from '../slots.js';

// The box beside the pointer: the date, and the reading of each slot in the chart.
export default function ChartTip({ active, payload, slots }) {
  if (!active || !payload?.length) return null;
  const day = payload[0].payload;

  return (
    <div className="rounded-lg border border-line bg-raised px-3 py-2 shadow-float" role="status">
      <p className="font-semibold">{formatDay(day.date)}</p>
      {slots.map((slot) => (
        <p key={slot} className="flex justify-between gap-6">
          <span className="text-ink-soft">{SLOT_LABELS[slot]}</span>
          {day[slot] ? `${day[slot]} mg/dl` : 'No reading'}
        </p>
      ))}
    </div>
  );
}
