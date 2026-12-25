import { render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import DayHero from '../src/components/DayHero.jsx';

// A disc is only a picture, so it has no role or name to find it by.
const filledDiscs = (container) => container.getElementsByClassName('bg-(--sky-fill)');

afterEach(() => {
  vi.useRealTimers();
});

test('fills no disc and counts nothing while the readings are loading', () => {
  const { container } = render(<DayHero name="Asha" hour={8} />);

  expect(filledDiscs(container)).toHaveLength(0);
  expect(screen.getByText('– of 4')).toBeInTheDocument();
  expect(screen.queryByText('0 of 4')).not.toBeInTheDocument();
});

test('fills a disc only for a moment with a reading', () => {
  const { container, rerender } = render(<DayHero name="Asha" hour={8} readings={[]} />);
  expect(filledDiscs(container)).toHaveLength(0);

  rerender(<DayHero name="Asha" hour={8} readings={[{ slot: 'after_lunch', value: 120 }]} />);

  expect(filledDiscs(container)).toHaveLength(1);
  expect(screen.getByText('1 of 4')).toBeInTheDocument();
});

test('greets by the hour of the server, not by the clock of the browser', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 0, 1, 23, 0));

  render(<DayHero name="Asha" hour={8} />);

  expect(screen.getByRole('heading', { name: 'Good morning, Asha' })).toBeInTheDocument();
});
