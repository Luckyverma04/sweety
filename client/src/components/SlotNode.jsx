import { SLOT_ICONS } from '../slots.js';

// One moment of the day. It is filled once its reading is recorded.
export default function SlotNode({ slot, isRecorded }) {
  const Icon = SLOT_ICONS[slot];
  const look = isRecorded
    ? 'border-accent bg-accent text-on-accent'
    : 'border-line-strong bg-surface text-ink-soft';

  return (
    <span
      className={`grid size-11 shrink-0 place-items-center rounded-full border-2 transition-colors duration-500 ${look}`}
      aria-hidden="true"
    >
      <Icon className="size-5" />
    </span>
  );
}
