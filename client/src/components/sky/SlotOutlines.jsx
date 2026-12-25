import { SLOTS } from '../../slots.js';
import SlotPicture from './SlotPicture.jsx';

// The pictures of the 4 slots as outlines, for a place that has no readings to show.
export default function SlotOutlines({ className = '' }) {
  return (
    <div className={`flex gap-2 ${className}`} aria-hidden="true">
      {SLOTS.map((slot) => (
        <SlotPicture key={slot} slot={slot} className="h-18 max-w-54 flex-1 rounded-xl" />
      ))}
    </div>
  );
}
