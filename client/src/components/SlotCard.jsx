import { Check, Clock, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { describeUsualTime } from '../slotTimes.js';
import { SLOT_ICONS, SLOT_LABELS } from '../slots.js';
import { buttonClass } from './buttonClass.js';
import SlotPicture from './SlotPicture.jsx';

const STATES = {
  recorded: ['Recorded', Check],
  upcoming: ['Upcoming', Clock],
  missing: ['Not recorded', Minus],
};

// A phone has one line for the time and the button, so it says it shorter.
function UsualTime({ slot, times }) {
  const time = describeUsualTime(slot, times).replace('Usually around ', '');
  return (
    <p className="text-ink-soft">
      <span className="max-sm:hidden">Usually around</span>
      <span className="sm:hidden">Around</span> {time}
    </p>
  );
}

function CardValue({ slot, reading, state, times }) {
  if (!reading) {
    if (state === 'upcoming') return <UsualTime slot={slot} times={times} />;
    return <p className="text-ink-soft">No reading yet</p>;
  }
  return (
    <p className="flex items-baseline gap-1">
      <strong className="text-4xl leading-none font-bold tracking-[-0.02em]">{reading.value}</strong>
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
    <div className="ml-auto flex">
      <button
        id={`edit-${slot}`}
        className={buttonClass(hasReading ? 'outline' : 'primary', 'min-w-11 px-3')}
        type="button"
        aria-label={`${editText} ${label}`}
        onClick={onEdit}
      >
        <EditIcon className="size-4" />
        {/* 4 narrow cards, and the narrowest phones, have no room for "Edit" beside the value. */}
        <span className={hasReading ? 'max-[22.5rem]:hidden lg:max-xl:hidden' : ''}>
          {editText}
        </span>
      </button>
      {hasReading && (
        <button
          id={`delete-${slot}`}
          className={buttonClass('ghost', 'w-11 -mr-2')}
          type="button"
          aria-label={`Delete ${label}`}
          onClick={onDelete}
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </div>
  );
}

// One moment of the day, with the picture of its hour and its reading or a button to add one: a
// row on a phone, and a card on a wider screen. state is 'recorded', 'upcoming' or 'missing'.
export default function SlotCard({
  slot,
  reading,
  state = reading ? 'recorded' : 'missing',
  isLoading,
  times,
  canAdd = true,
  onEdit,
  onDelete,
}) {
  const Icon = SLOT_ICONS[slot];
  const [stateText, StateIcon] = STATES[state];

  return (
    <li className="tile grid grid-cols-[6rem_1fr] overflow-hidden sm:flex sm:flex-col">
      <div className="relative min-h-32 sm:h-34 sm:min-h-0">
        <SlotPicture slot={slot} isRecorded={Boolean(reading)} />
        {!isLoading && (
          <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-lg bg-surface px-1.5 py-0.5 text-xs font-bold shadow-card sm:bottom-2.5 sm:left-2.5 sm:px-2 sm:text-[0.8125rem]">
            <StateIcon className="size-3 text-accent max-sm:hidden" aria-hidden="true" />
            {stateText}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-3 sm:p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Icon className="size-4.5 shrink-0 text-accent max-sm:hidden" aria-hidden="true" />
          {SLOT_LABELS[slot]}
        </h2>
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1">
          {isLoading ? (
            <span className="h-9 w-28 animate-pulse rounded-xl bg-quiet" />
          ) : (
            <>
              <CardValue slot={slot} reading={reading} state={state} times={times} />
              {(reading || canAdd) && (
                <CardButtons
                  slot={slot}
                  hasReading={Boolean(reading)}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              )}
            </>
          )}
        </div>
      </div>
    </li>
  );
}
