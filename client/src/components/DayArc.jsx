import { SLOTS } from '../slots.js';
import { CURVE, POINTS } from './dayCurve.js';
import SlotNode from './SlotNode.jsx';

// The day as an arc, with its recorded moments filled. It is only a picture: the page says the
// same in words.
export default function DayArc({ recorded = [], className }) {
  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <svg className="size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path
          d={CURVE}
          className="fill-none stroke-line stroke-2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {SLOTS.map((slot, index) => (
        <span key={slot} style={POINTS[index]} className="absolute -translate-1/2">
          <SlotNode slot={slot} isRecorded={recorded.includes(slot)} />
        </span>
      ))}
    </div>
  );
}
