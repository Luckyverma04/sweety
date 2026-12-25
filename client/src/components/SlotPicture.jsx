import Scene from './Scene.jsx';

const SCENE_OF = {
  morning_fasting: 'morning',
  after_breakfast: 'breakfast',
  after_lunch: 'lunch',
  after_dinner: 'dinner',
};

// The scene of one slot's hour. It is softer until the slot has a reading. It never depends on the
// value, so it cannot judge a reading.
export default function SlotPicture({ slot, isRecorded = false, className = 'size-full' }) {
  return (
    <div
      className={`slot-picture ${className}`}
      data-slot={slot}
      data-recorded={isRecorded}
      aria-hidden="true"
    >
      <Scene name={SCENE_OF[slot]} width={320} height={150} fill className="size-full" />
    </div>
  );
}
