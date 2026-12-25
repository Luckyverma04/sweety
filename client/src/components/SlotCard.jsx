import { Pencil, Plus, Trash2 } from 'lucide-react';
import { SLOT_LABELS } from '../slots.js';
import { buttonClass } from './buttonClass.js';
import SlotNode from './SlotNode.jsx';

function CardValue({ reading }) {
  if (!reading) return <p className="text-ink-soft">Not recorded</p>;
  return (
    <p className="flex items-baseline gap-1.5">
      <strong className="text-4xl leading-none font-bold tracking-tight sm:text-5xl lg:text-6xl">
        {reading.value}
      </strong>
      <span className="text-ink-soft">mg/dl</span>
    </p>
  );
}

// Each button names its slot for screen readers, because a page holds 4 Edit buttons.
function CardButtons({ slot, hasReading, onEdit, onDelete }) {
  const label = SLOT_LABELS[slot];
  const editText = hasReading ? 'Edit' : 'Add';
  const EditIcon = hasReading ? Pencil : Plus;

  return (
    <>
      <button
        id={`edit-${slot}`}
        className={buttonClass(hasReading ? 'outline' : 'soft', 'px-3 sm:px-4')}
        type="button"
        aria-label={`${editText} ${label}`}
        onClick={onEdit}
      >
        <EditIcon className="size-4" />
        {editText}
      </button>
      {hasReading && (
        <button
          id={`delete-${slot}`}
          className={buttonClass('ghost', 'w-11 max-sm:-mr-3')}
          type="button"
          aria-label={`Delete ${label}`}
          onClick={onDelete}
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </>
  );
}

// One moment of the day, with its reading or a button to add one: a row on a phone, and a card on a
// wider screen. Under the arc of the dashboard the card is centred, and the arc shows its icon.
export default function SlotCard({ slot, reading, isLoading, isUnderArc, onEdit, onDelete }) {
  return (
    <li
      className={`grid grid-cols-[auto_1fr_auto] content-center items-center gap-x-3 gap-y-1 p-4 sm:gap-y-5 sm:p-6 ${isUnderArc ? 'sm:justify-items-center' : ''}`}
    >
      <span
        className={`row-span-2 max-[22rem]:hidden sm:row-span-1 ${isUnderArc ? 'sm:hidden' : ''}`}
      >
        <SlotNode slot={slot} isRecorded={Boolean(reading)} />
      </span>
      <h2
        className={`font-semibold max-sm:col-start-2 ${isUnderArc ? 'sm:col-span-full' : 'sm:col-span-2'}`}
      >
        {SLOT_LABELS[slot]}
      </h2>
      <div className="col-start-2 flex h-9 items-center sm:col-span-full sm:h-12 lg:h-15">
        {isLoading ? (
          <span className="h-8 w-28 animate-pulse rounded-lg bg-quiet" />
        ) : (
          <CardValue reading={reading} />
        )}
      </div>
      {/* On the narrowest phone the buttons always get the same room, so that a slot's name wraps
          the same before and after its reading arrives. */}
      <div className="col-start-3 row-span-2 row-start-1 flex min-h-11 max-[22rem]:min-w-28 max-[22rem]:justify-end sm:col-span-full sm:row-span-1 sm:row-start-3">
        {!isLoading && (
          <CardButtons
            slot={slot}
            hasReading={Boolean(reading)}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        )}
      </div>
    </li>
  );
}
