import { act, render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import Sky from '../src/components/sky/Sky.jsx';

test('is only a picture, hidden from screen readers', () => {
  const { container } = render(<Sky />);

  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  expect(container.childNodes).toHaveLength(1);
  expect(container).toHaveTextContent(/^$/);
});

test('holds the mountains of the day and of the night, with nothing to read out', () => {
  vi.useFakeTimers();
  const { container } = render(<Sky />);
  const found = () => [...container.querySelectorAll('.sky-mountains img')];

  // By day only the day is loaded at first, and the night a while after the page has loaded.
  expect(found()).toHaveLength(1);
  act(() => vi.advanceTimersByTime(3000));
  const pictures = found();
  vi.useRealTimers();

  expect(pictures.map((one) => one.getAttribute('src'))).toEqual([
    expect.stringContaining('hero-day'),
    expect.stringContaining('hero-night'),
  ]);
  expect(pictures.map((one) => one.alt)).toEqual(['', '']);
});

test('draws the sun and moon, then the clouds, then the mountains in front of them', () => {
  const { container } = render(<Sky />);
  const layers = [...container.firstChild.children].map((layer) => layer.getAttribute('class'));

  expect(layers.slice(-3)).toEqual(['sky-wheel', 'sky-clouds', 'sky-mountains']);
});
