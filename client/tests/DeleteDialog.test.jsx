import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import DeleteDialog from '../src/components/DeleteDialog.jsx';
import { fakeFetch, refusal, reply } from './fakeFetch.js';

const READING = { id: 5, date: '2026-10-15', slot: 'after_lunch', value: 130 };

function open() {
  const onDeleted = vi.fn();
  const onClose = vi.fn();
  render(<DeleteDialog reading={READING} onDeleted={onDeleted} onClose={onClose} />);
  return { user: userEvent.setup(), onDeleted, onClose };
}

const button = (name) => screen.getByRole('button', { name });

test('asks first, with the focus on Cancel, and deletes nothing on Cancel', async () => {
  const fetch = fakeFetch(() => reply(204));
  const { user, onClose } = open();

  expect(screen.getByRole('alertdialog', { name: 'Delete this reading?' })).toHaveTextContent(
    'After lunch, 15 Oct 2026: 130 mg/dl. You cannot undo this.'
  );
  expect(button('Cancel')).toHaveFocus();
  await user.keyboard('{Enter}');

  expect(onClose).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});

test('deletes only after Delete is pressed', async () => {
  const fetch = fakeFetch(() => reply(204));
  const { user, onDeleted } = open();
  expect(fetch).not.toHaveBeenCalled();

  await user.click(button('Delete'));

  expect(fetch).toHaveBeenCalledWith('/api/readings/5', expect.objectContaining({ method: 'DELETE' }));
  expect(onDeleted).toHaveBeenCalledWith(READING);
});

test('stays open with the message when the delete fails', async () => {
  fakeFetch(() => refusal(500, 'Something went wrong. Please try again.'));
  const { user, onDeleted, onClose } = open();

  await user.click(button('Delete'));

  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
  expect(screen.getByRole('alertdialog')).toBeVisible();
  expect(button('Delete')).toBeEnabled();
  expect(onDeleted).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

test('tells the page when another window has deleted the reading', async () => {
  fakeFetch(() => refusal(404, 'This reading does not exist.'));
  const { user, onDeleted } = open();

  await user.click(button('Delete'));

  expect(onDeleted).toHaveBeenCalledWith(READING, 'This reading does not exist.');
});
