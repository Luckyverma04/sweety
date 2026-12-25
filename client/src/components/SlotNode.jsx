import { SLOT_ICONS } from '../slots.js';

// One moment of the day. It is filled once its reading is recorded. The colours come from sky.css,
// because on the Dashboard the moments stand over the sky.
export default function SlotNode({ slot, isRecorded }) {
  const Icon = SLOT_ICONS[slot];
  const look = isRecorded
    ? 'border-(--sky-fill) bg-(--sky-fill) text-(--sky-on)'
    : 'border-(--sky-ring) bg-(--sky-paper) text-(--sky-ink)';

  return (
    <span
      className={`keep-fill grid size-12 shrink-0 place-items-center rounded-full border-2 transition-colors duration-500 ${look}`}
      aria-hidden="true"
    >
      <Icon className="size-5" />
    </span>
  );
}
