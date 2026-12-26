import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import { formatDate } from '../dates.js';
import { SLOT_LABELS, SLOTS } from '../slots.js';
import { getSlotState, getUsualTimes } from '../slotTimes.js';
import { noteReadingForm } from '../usageEvents.js';
import DeleteDialog from './DeleteDialog.jsx';
import ReadingDialog from './ReadingDialog.jsx';
import SlotCard from './SlotCard.jsx';

// The 4 slots of one day, with the dialogs to add, edit and delete. readings is undefined until
// they have loaded. reload() loads this day again, and showDate(date) shows another one.
export default function DayReadings({
  date,
  readings,
  isLoading,
  reload,
  showDate,
  className,
}) {
  const { notify } = useOutletContext();
  const { today, hour, lastDay, reminderSlots, refreshProfile } = useAuth();
  const times = getUsualTimes(reminderSlots);
  // The open dialog, if any: { action, reading }. A reading without an id is a new one.
  const [dialog, setDialog] = useState(null);
  // The button that gets the focus once the dialog is closed: { id, date }.
  const nextFocus = useRef(null);

  // Back can show another day behind an open dialog. The dialog belongs to its own day.
  if (dialog && dialog.reading.date !== date) setDialog(null);

  // Runs after every change, because on another day the button is there only after loading.
  useEffect(() => {
    if (dialog || nextFocus.current?.date !== date) return;
    const button = document.getElementById(nextFocus.current.id);
    if (!button) return;
    button.focus();
    nextFocus.current = null;
  });

  function openDialog(action, reading) {
    nextFocus.current = { id: `${action}-${reading.slot}`, date };
    setDialog({ action, reading });
    if (action === 'edit') noteReadingForm('opened');
  }

  function closeUnsavedForm() {
    noteReadingForm('closed');
    closeDialog();
  }

  // Every way out of a dialog loads the day again, because another tab may have changed it too.
  // The bell and the last day that can be looked at may have changed with it.
  function closeDialog() {
    setDialog(null);
    reload();
    if (reminderSlots || lastDay) refreshProfile();
  }

  function handleSaved(saved) {
    notify(`Saved: ${SLOT_LABELS[saved.slot]}, ${formatDate(saved.date)}.`);
    // The reading can now be in another slot or on another day.
    nextFocus.current = { id: `edit-${saved.slot}`, date: saved.date };
    closeDialog();
    if (saved.date !== date) showDate(saved.date);
  }

  // message is set when the reading was already gone.
  function handleDeleted(
    { slot },
    message = `Deleted: ${SLOT_LABELS[slot]}, ${formatDate(date)}.`
  ) {
    notify(message);
    nextFocus.current = { id: `edit-${slot}`, date };
    closeDialog();
    // A day after today can only be looked at while it has a reading.
    if (date > today) showDate(today);
  }

  return (
    <>
      <ul
        className={`transition-opacity aria-busy:opacity-70 aria-busy:delay-300 ${className}`}
        aria-busy={isLoading}
      >
        {SLOTS.map((slot) => {
          const reading = readings?.find((one) => one.slot === slot);
          return (
            <SlotCard
              key={slot}
              slot={slot}
              reading={reading}
              state={getSlotState(slot, {
                isRecorded: Boolean(reading),
                isToday: date === today,
                hour,
                times,
              })}
              times={times}
              // After a move west a later day can be looked at, but nothing can be added to it.
              canAdd={date <= today}
              isLoading={!readings}
              onEdit={() => openDialog('edit', reading ?? { date, slot })}
              onDelete={() => openDialog('delete', reading)}
            />
          );
        })}
      </ul>
      {dialog?.action === 'edit' && (
        <ReadingDialog
          reading={dialog.reading}
          onSaved={handleSaved}
          onClose={closeUnsavedForm}
        />
      )}
      {dialog?.action === 'delete' && (
        <DeleteDialog reading={dialog.reading} onDeleted={handleDeleted} onClose={closeDialog} />
      )}
    </>
  );
}
