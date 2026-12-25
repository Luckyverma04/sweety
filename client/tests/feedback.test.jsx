import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { fakeFetch, refusal, reply } from './fakeFetch.js';

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com' };

function visit(canSendFeedback, answers = []) {
  const fetch = fakeFetch((path) => {
    if (path === '/api/auth/me') {
      return reply(200, { user: ANN, today: '2026-12-25', hour: 10, canSendFeedback });
    }
    if (path === '/api/feedback') return answers.shift()();
    return reply(200, { readings: [] });
  });
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  return { user: userEvent.setup(), fetch };
}

async function openMenu(user) {
  await user.click(await screen.findByRole('button', { name: /Account of/ }));
}

test('without the form the menu has no item for it', async () => {
  const { user } = visit(undefined);

  await openMenu(user);

  expect(screen.queryByRole('menuitem', { name: 'Send feedback' })).not.toBeInTheDocument();
});

test('shows a refusal beside its field, keeps the text, and sends again', async () => {
  const { user, fetch } = visit(true, [
    () => refusal(400, 'Please write a message.', 'message'),
    () => reply(204),
  ]);

  await openMenu(user);
  await user.click(screen.getByRole('menuitem', { name: 'Send feedback' }));
  const dialog = await screen.findByRole('dialog', { name: 'Send feedback' });
  expect(dialog).toHaveTextContent('Please write nothing about your health.');
  await user.click(within(dialog).getByRole('button', { name: 'Send' }));
  expect(await within(dialog).findByText('Please write a message.')).toBeVisible();
  await user.type(within(dialog).getByLabelText('Message'), 'More colours');
  await user.click(within(dialog).getByRole('button', { name: 'Send' }));

  expect(await screen.findByText('Thank you. Your message was sent.')).toBeVisible();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  const [, sent] = fetch.mock.calls.filter(([path]) => path === '/api/feedback').at(-1);
  expect(JSON.parse(sent.body)).toEqual({ topic: 'problem', message: 'More colours' });
});
