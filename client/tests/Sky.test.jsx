import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import Sky from '../src/components/sky/Sky.jsx';

const propsIn = (container) =>
  [...container.querySelectorAll('[data-prop]')].map((one) => one.dataset.prop);

test('is only a picture, hidden from screen readers', () => {
  const { container } = render(<Sky />);

  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  expect(container.childNodes).toHaveLength(1);
  expect(container).toHaveTextContent(/^$/);
});

test.each(['cabin', 'mailbox', 'lantern', 'tree'])('shows the %s in all 3 lights', (prop) => {
  const { container } = render(<Sky prop={prop} />);

  expect(propsIn(container)).toEqual([prop, prop, prop]);
});

test('can stand without a prop', () => {
  const { container } = render(<Sky />);

  expect(propsIn(container)).toEqual([]);
});

test('gives every gradient of the page its own name', () => {
  const { container } = render(
    <>
      <Sky />
      <Sky />
    </>
  );
  const ids = [...container.querySelectorAll('[id]')].map((one) => one.id);

  expect(ids).toHaveLength(6);
  expect(new Set(ids).size).toBe(6);
});
