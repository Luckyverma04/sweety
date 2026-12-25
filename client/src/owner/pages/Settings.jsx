import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import Box, { Facts } from '../Box.jsx';
import ConfirmAction from '../ConfirmAction.jsx';
import { ownerApi } from '../ownerApi.js';
import OwnerPage, { Waiting } from '../OwnerPage.jsx';
import { PERIOD_SETTINGS, SWITCHES } from '../settingWords.js';
import { useOwnerData } from '../useOwner.js';

const FIELD = 'rounded-xl border-[1.5px] border-line-strong bg-surface px-3 text-ink';

// One setting: its name, a sentence, and what changes it.
function Row({ name, about, children }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <span className="min-w-0 flex-1 basis-64">
        <span className="block font-semibold">{name}</span>
        {about && <span className="text-ink-soft">{about}</span>}
      </span>
      {children}
    </li>
  );
}

function Switch({ name, label, about, isOn, save }) {
  const action = isOn ? 'Switch off' : 'Switch on';
  return (
    <Row name={`${label}: ${isOn ? 'on' : 'off'}`} about={about}>
      <ConfirmAction
        trigger={action}
        name={`${action}: ${label}`}
        title={`${action} “${label}”?`}
        description={about}
        actionLabel={action}
        run={() => save(name, !isOn)}
      />
    </Row>
  );
}

function Period({ name, label, days, current, save }) {
  const [chosen, setChosen] = useState(current);
  return (
    <Row name={label} about={`${current} days.`}>
      <span className="flex gap-2">
        <select
          className={`h-11 ${FIELD}`}
          aria-label={label}
          value={chosen}
          onChange={(event) => setChosen(Number(event.target.value))}
        >
          {days.map((number) => (
            <option key={number} value={number}>
              {number} days
            </option>
          ))}
        </select>
        <ConfirmAction
          trigger="Save"
          name={`Save: ${label}`}
          title={`Keep for ${chosen} days?`}
          description="Older entries are deleted at the next clean-up and cannot be brought back."
          actionLabel="Save"
          run={() => save(name, chosen)}
        />
      </span>
    </Row>
  );
}

function Message({ current, save }) {
  const [text, setText] = useState(current);
  return (
    <Box title="Message to all users">
      <label className="mb-2 block text-ink-soft" htmlFor="message">
        A line under the header, such as planned maintenance. Empty: no line.
      </label>
      <textarea
        className={`mb-3 block min-h-20 w-full py-2 ${FIELD}`}
        id="message"
        maxLength={200}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <ConfirmAction
        trigger="Save message"
        title={text.trim() ? 'Show this message to everyone?' : 'Show no message?'}
        description={text.trim() || 'The line under the header goes.'}
        actionLabel="Save"
        run={() => save('message', text)}
      />
    </Box>
  );
}

function fixedFacts({ isEmailOn, loginLimit, registerLimit, codeMinutes, timeZone }) {
  return [
    ['Codes by email', isEmailOn ? 'On' : 'Off'],
    ['Failed logins allowed in 15 minutes, per address', loginLimit],
    ['Registrations allowed in 15 minutes, per address', registerLimit],
    ['A code from an email works for', `${codeMinutes} minutes`],
    ['Time zone', timeZone],
  ];
}

export default function Settings() {
  const { notify } = useOutletContext();
  const { data, error, reload } = useOwnerData('/settings');

  async function save(name, value) {
    await ownerApi('/settings', { method: 'PUT', body: { name, value } });
    reload();
    notify('Saved.');
  }

  return (
    <OwnerPage title="Settings" about="What can be switched here. Each change is written into the audit log.">
      {!data && <Waiting error={error} onRetry={reload} />}
      {data && (
        <div className="grid max-w-3xl gap-5">
          <Box title="Switches">
            <ul className="divide-y divide-line">
              {SWITCHES.map(([name, label, about]) => (
                <Switch key={name} name={name} label={label} about={about} isOn={data.settings[name]} save={save} />
              ))}
            </ul>
          </Box>
          <Message current={data.settings.message} save={save} />
          <Box title="How long entries are kept">
            <ul className="divide-y divide-line">
              {PERIOD_SETTINGS.map(([name, label, days]) => (
                <Period key={name} name={name} label={label} days={days} current={data.settings[name]} save={save} />
              ))}
            </ul>
          </Box>
          <Box title="Set on the server">
            <p className="mb-2 text-ink-soft">These protect accounts and cannot be changed here.</p>
            <Facts items={fixedFacts(data.fixed)} />
          </Box>
        </div>
      )}
    </OwnerPage>
  );
}
