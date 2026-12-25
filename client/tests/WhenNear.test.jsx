import { act, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import WhenNear from '../src/components/WhenNear.jsx';

test('keeps a text in place of its content until it comes near the screen', () => {
  let comeNear;
  const disconnect = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        comeNear = () => callback([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect = disconnect;
    }
  );
  render(
    <WhenNear label="Chart of the readings">
      <p>The chart</p>
    </WhenNear>
  );

  expect(screen.getByText('Chart of the readings')).toBeInTheDocument();
  expect(screen.queryByText('The chart')).toBeNull();

  act(() => comeNear());

  expect(screen.getByText('The chart')).toBeInTheDocument();
  expect(screen.queryByText('Chart of the readings')).toBeNull();
  // Once drawn it stays, so nothing watches it any more.
  expect(disconnect).toHaveBeenCalled();
});
