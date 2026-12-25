import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import ReadingDialog from '../src/components/ReadingDialog.jsx';
import { AuthContext } from '../src/context/useAuth.js';
import { fakeFetch, holdAnswer, refusal, reply, sentBody } from './fakeFetch.js';

const NEW = { date: '2026-10-15', slot: 'after_lunch' };
const OLD = { ...NEW, id: 5, value: 130 };

function open(reading = NEW) {
  const onSaved = vi.fn();
  const onClose = vi.fn();
  render(
    <AuthContext value={{ today: '2026-10-20' }}>
      <ReadingDialog reading={reading} onSaved={onSaved} onClose={onClose} />
    </AuthContext>
  );
  return { user: userEvent.setup(), onSaved, onClose };
}

const valueField = () => screen.getByLabelText('Glucose value (40 to 600)');
const saveButton = () => screen.getByRole('button', { name: 'Save reading' });

describe('what is sent', () => {
  test.each([
    ['nothing', '', null],
    ['95.5', '95.5', '95.5'],
    ['40', '40', 40],
    ['600', '600', 600],
  ])('%s typed', async (name, typed, sent) => {
    const fetch = fakeFetch(() => reply(201, { reading: OLD }));
    const { user } = open();

    if (typed) await user.type(valueField(), typed);
    await user.click(saveButton());

    expect(fetch).toHaveBeenCalledWith('/api/readings', expect.objectContaining({ method: 'POST' }));
    expect(sentBody(fetch)).toEqual({ ...NEW, value: sent });
  });

  test('an edit can move the reading to another slot and day', async () => {
    const fetch = fakeFetch(() => reply(200, { reading: OLD }));
    const { user, onSaved } = open(OLD);
    expect(screen.getByRole('dialog', { name: 'Edit reading' })).toBeVisible();

    await user.selectOptions(screen.getByLabelText('Slot'), 'After dinner');
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-10-14' } });
    await user.click(saveButton());

    expect(fetch).toHaveBeenCalledWith('/api/readings/5', expect.objectContaining({ method: 'PUT' }));
    expect(sentBody(fetch)).toEqual({ date: '2026-10-14', slot: 'after_dinner', value: 130 });
    expect(onSaved).toHaveBeenCalledWith(OLD);
  });
});

test.each([
  ['value', 'Glucose value (40 to 600)', 'Value must be between 40 and 600 mg/dl.'],
  ['slot', 'Slot', 'You already have an After lunch reading for this date.'],
  ['date', 'Date', 'Date cannot be in the future.'],
])("shows the server's message beside the %s field, with the focus", async (field, label, message) => {
  fakeFetch(() => refusal(400, message, field));
  const { user, onSaved } = open();

  await user.type(valueField(), '39');
  await user.click(saveButton());

  const input = screen.getByLabelText(label);
  expect(await screen.findByText(message)).toBeVisible();
  expect(input).toHaveAccessibleDescription(message);
  expect(input).toHaveAttribute('aria-invalid', 'true');
  // The focus moves in an effect, which may run after the message is there.
  await waitFor(() => expect(input).toHaveFocus());
  expect(onSaved).not.toHaveBeenCalled();
});

test('keeps what was typed when the server cannot be reached, and can save again', async () => {
  const fetch = fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')));
  const { user, onClose } = open();

  await user.type(valueField(), '123');
  await user.click(saveButton());

  expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
  expect(valueField()).toHaveValue('123');
  expect(saveButton()).toBeEnabled();
  expect(onClose).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledOnce();
});

test('cannot be saved twice, or closed, while it is saving', async () => {
  const save = holdAnswer();
  const fetch = fakeFetch(() => save.answer);
  const { user, onClose } = open();

  await user.type(valueField(), '123');
  await user.click(saveButton());
  const busy = screen.getByRole('button', { name: 'Saving…' });
  await user.click(busy);
  await user.keyboard('{Enter}{Escape}');

  expect(busy).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(fetch).toHaveBeenCalledOnce();
  expect(onClose).not.toHaveBeenCalled();
});

describe('after dinner, early in the day', () => {
  const DINNER = { date: '2026-10-20', slot: 'after_dinner' };
  const QUESTION = 'Is this for yesterday evening?';

  function openAt(hour, reading = DINNER) {
    render(
      <AuthContext value={{ today: '2026-10-20', hour }}>
        <ReadingDialog reading={reading} onSaved={vi.fn()} onClose={vi.fn()} />
      </AuthContext>
    );
    return userEvent.setup();
  }

  test('asks, and sets yesterday only when the button is pressed', async () => {
    const fetch = fakeFetch(() => reply(201, { reading: OLD }));
    const user = openAt(8);
    expect(screen.getByText(QUESTION)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Use yesterday’s date' }));
    expect(screen.getByLabelText('Date')).toHaveValue('2026-10-19');
    expect(screen.queryByText(QUESTION)).not.toBeInTheDocument();
    await user.type(valueField(), '120');
    await user.click(saveButton());

    expect(sentBody(fetch)).toEqual({ date: '2026-10-19', slot: 'after_dinner', value: 120 });
  });

  test('can be ignored: the reading is saved for today', async () => {
    const fetch = fakeFetch(() => reply(201, { reading: OLD }));
    const user = openAt(11);

    await user.type(valueField(), '120');
    await user.click(saveButton());

    expect(sentBody(fetch)).toEqual({ ...DINNER, value: 120 });
  });

  test.each([
    ['from noon on', 12, DINNER],
    ['for another slot', 8, { ...DINNER, slot: 'after_lunch' }],
    ['for another day', 8, { ...DINNER, date: '2026-10-18' }],
    ['when a reading is edited', 8, { ...DINNER, id: 3, value: 100 }],
  ])('does not ask %s', (name, hour, reading) => {
    openAt(hour, reading);

    expect(screen.queryByText(QUESTION)).not.toBeInTheDocument();
  });
});
