import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import SlotCard from '../src/components/SlotCard.jsx';

// The picture of a card as it is drawn, without the names React made up for its gradient.
function drawPicture(value) {
  const reading = value === undefined ? undefined : { slot: 'after_lunch', value };
  const { container, unmount } = render(<SlotCard slot="after_lunch" reading={reading} />);
  const picture = container.querySelector('.slot-picture').outerHTML.replaceAll(/_r_\w+?_/g, '');
  unmount();
  return picture;
}

test('the picture shows whether there is a reading', () => {
  expect(drawPicture(undefined)).toContain('data-recorded="false"');
  expect(drawPicture(110)).toContain('data-recorded="true"');
});

test('the picture is the same for the lowest and the highest value', () => {
  expect(drawPicture(40)).toBe(drawPicture(600));
});
