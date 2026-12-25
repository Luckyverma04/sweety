import { useEffect, useRef, useState } from 'react';
import { useLocation, useOutletContext } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/useAuth.js';
import { useApi } from '../hooks/useApi.js';
import { formatClock } from '../slotTimes.js';
import { SLOT_LABELS, SLOTS } from '../slots.js';
import { buttonClass } from './buttonClass.js';
import ErrorMessage from './ErrorMessage.jsx';
import FormField from './FormField.jsx';
import LoadError from './LoadError.jsx';
import Panel from './Panel.jsx';
import Skeleton from './Skeleton.jsx';

// "00:00" to "23:30".
const TIMES = Array.from({ length: 48 }, (unused, i) => {
  const hour = String(Math.floor(i / 2)).padStart(2, '0');
  return `${hour}:${i % 2 ? '30' : '00'}`;
});

const EMAIL_NOTES = {
  off: 'This server does not send reminder emails.',
  unconfirmed:
    'To get emails, first confirm your address with a code: log out and choose “Forgot password?” on the Log in page.',
  confirmed: 'An email names only the time of day, such as “After lunch”. It can be turned off from the email.',
};

function Check({ label, checked, onChange, ...props }) {
  return (
    <label className="flex min-h-11 items-center gap-3 font-semibold has-disabled:opacity-60">
      <input
        {...props}
        className="size-5 shrink-0 accent-accent"
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

function SlotRow({ slot, chosen, onChange }) {
  const label = SLOT_LABELS[slot];
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-quiet px-3 py-1">
      <Check label={label} checked={chosen.isOn} onChange={(isOn) => onChange({ ...chosen, isOn })} />
      <select
        className="h-11 shrink-0 rounded-xl border-[1.5px] border-line-strong bg-surface px-2"
        aria-label={`Time for ${label}`}
        value={chosen.time}
        onChange={(event) => onChange({ ...chosen, time: event.target.value })}
      >
        {TIMES.map((time) => (
          <option key={time} value={time}>
            {formatClock(time)}
          </option>
        ))}
      </select>
    </div>
  );
}

// The zones that this browser knows, and the saved one, which it may know by another name.
function listZones(saved) {
  const known = Intl.supportedValuesOf('timeZone');
  return [...new Set([...known, 'UTC', ...(saved ? [saved] : [])])].sort();
}

function ReminderForm({ data }) {
  const { notify } = useOutletContext();
  const { refreshProfile } = useAuth();
  const [settings, setSettings] = useState(data.settings);
  const [error, setError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const change = (changes) => setSettings((old) => ({ ...old, ...changes }));

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const saved = await api('/api/reminders/settings', { method: 'PUT', body: settings });
      setSettings(saved.settings);
      // The time zone decides what day it is, and the Dashboard shows the times.
      await refreshProfile();
      notify('Your reminders were saved.');
    } catch (failure) {
      setError(failure);
    }
    setIsSaving(false);
  }

  return (
    <form className="grid gap-5" onSubmit={handleSubmit} noValidate>
      <Check label="Remind me" checked={settings.isOn} onChange={(isOn) => change({ isOn })} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-semibold">When</legend>
          {SLOTS.map((slot) => (
            <SlotRow
              key={slot}
              slot={slot}
              chosen={settings.slots[slot]}
              onChange={(chosen) => change({ slots: { ...settings.slots, [slot]: chosen } })}
            />
          ))}
          <p className="text-sm text-ink-soft">
            The times are suggestions, not medical advice. No reminder comes for a slot that you have
            recorded.
          </p>
        </fieldset>
        <div className="grid gap-4">
          <div>
            <FormField
              label="Your time zone"
              name="timeZone"
              as="select"
              error={error}
              value={settings.timeZone ?? ''}
              onChange={(event) => change({ timeZone: event.target.value || null })}
            >
              <option value="">Default ({data.defaultTimeZone})</option>
              {listZones(data.settings.timeZone).map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </FormField>
            <p className="mt-1.5 text-sm text-ink-soft">
              It decides what “today” is for you everywhere in Sweety.
            </p>
          </div>
          <div>
            <Check
              label="Also send an email"
              checked={settings.byEmail && data.emailState === 'confirmed'}
              disabled={data.emailState !== 'confirmed'}
              aria-describedby="email-note"
              onChange={(byEmail) => change({ byEmail })}
            />
            <p className="text-sm text-ink-soft" id="email-note">
              {EMAIL_NOTES[data.emailState]}
            </p>
          </div>
        </div>
      </div>
      {error && error.field !== 'timeZone' && <ErrorMessage>{error.message}</ErrorMessage>}
      <button
        className={buttonClass('primary', 'justify-self-start px-5 max-sm:justify-self-stretch')}
        type="submit"
        disabled={isSaving}
      >
        {isSaving ? 'Saving…' : 'Save reminders'}
      </button>
    </form>
  );
}

// The Reminders section of the Settings page. /settings#reminders leads straight to it.
export default function RemindersSettings({ className }) {
  const { data, error, reload } = useApi('/api/reminders/settings');
  // key changes with every visit, also with one from this page to itself.
  const { hash, key } = useLocation();
  const section = useRef(null);
  const isReady = Boolean(data);

  useEffect(() => {
    if (!isReady || hash !== '#reminders') return undefined;
    // Later, because the list of reminders gives the focus away as it closes.
    const timer = setTimeout(() => {
      // jsdom has no scrollIntoView().
      section.current.scrollIntoView?.();
      section.current.focus({ preventScroll: true });
    });
    return () => clearTimeout(timer);
  }, [isReady, hash, key]);

  return (
    <div id="reminders" ref={section} tabIndex={-1} className={`scroll-mt-4 outline-none ${className}`}>
      <Panel title="Reminders">
        {error && <LoadError error={error} onRetry={reload} />}
        {!data && !error && (
          <>
            <p className="sr-only" role="status">
              Loading…
            </p>
            <Skeleton className="h-96" />
          </>
        )}
        {data && <ReminderForm data={data} />}
      </Panel>
    </div>
  );
}
