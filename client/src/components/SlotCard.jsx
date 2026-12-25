import { Pencil, Plus, Trash2 } from 'lucide-react';
import { SLOT_ICONS, SLOT_LABELS } from '../slots.js';
import { buttonClass } from './buttonClass.js';
import SlotPicture from './sky/SlotPicture.jsx';

function CardValue({ reading }) {
  if (!reading) return <p className="text-ink-soft">Not recorded</p>;
  return (
    <p className="flex items-baseline gap-1.5">
      <strong className="text-[2.5rem] leading-none font-semibold tracking-[-0.03em] sm:text-[3.25rem]">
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
        className={buttonClass(
          hasReading ? 'outline' : 'soft',
          // The narrowest phones have no room for "Edit" beside the value.
          hasReading ? 'px-3 max-[22.5rem]:w-11 sm:px-4' : 'px-3 sm:px-4'
        )}
        type="button"
        aria-label={`${editText} ${label}`}
        onClick={onEdit}
      >
        <EditIcon className="size-4" />
        <span className={hasReading ? 'max-[22.5rem]:hidden' : ''}>{editText}</span>
      </button>
      {hasReading && (
        <button
          id={`delete-${slot}`}
          className={buttonClass('ghost', 'w-11 max-sm:-mr-2')}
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

// One moment of the day, with the picture of its hour and its reading or a button to add one: a
// row on a phone, and a card on a wider screen.
export default function SlotCard({ slot, reading, isLoading, onEdit, onDelete }) {
  const Icon = SLOT_ICONS[slot];

  return (
    <li
      className={
        'grid grid-cols-[4rem_1fr] overflow-hidden rounded-card border border-line ' +
        'bg-surface shadow-card min-[22.5rem]:grid-cols-[5.75rem_1fr] sm:flex ' +
        'sm:flex-col'
      }
    >
      <SlotPicture slot={slot} isRecorded={Boolean(reading)} className="sm:h-23" />
      <div
        className={
          'grid min-w-0 flex-1 grid-cols-[1fr_auto] content-center items-center gap-x-2 ' +
          'gap-y-1 p-3 max-[22.5rem]:px-2 sm:grid-cols-1 sm:gap-y-3 sm:p-5'
        }
      >
        <h2 className="col-span-full flex items-center gap-2 font-semibold">
          <Icon className="size-4.5 shrink-0 text-ink-soft" aria-hidden="true" />
          {SLOT_LABELS[slot]}
        </h2>
        <div className="flex h-11 items-center sm:h-13">
          {isLoading ? (
            <span className="h-9 w-28 animate-pulse rounded-xl bg-quiet" />
          ) : (
            <CardValue reading={reading} />
          )}
        </div>
        <div className="flex min-h-11 gap-1">
          {!isLoading && (
            <CardButtons
              slot={slot}
              hasReading={Boolean(reading)}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          )}
        </div>
      </div>
    </li>
  );
}
