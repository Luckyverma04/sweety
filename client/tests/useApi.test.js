import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { useApi } from '../src/hooks/useApi.js';
import { fakeFetch, holdAnswer, refusal, reply } from './fakeFetch.js';

function load(path) {
  return renderHook(({ address }) => useApi(address), { initialProps: { address: path } });
}

test('drops a late answer to an address that is no longer asked', async () => {
  const first = holdAnswer();
  fakeFetch((path) => (path === '/first' ? first.answer : reply(200, 'second')));
  const { result, rerender } = load('/first');

  rerender({ address: '/second' });
  await waitFor(() => expect(result.current.data).toBe('second'));
  await act(async () => first.send(reply(200, 'first')));

  expect(result.current.data).toBe('second');
  expect(result.current.isLoading).toBe(false);
});

test('never shows the data of one address under another', async () => {
  const second = holdAnswer();
  fakeFetch((path) => (path === '/first' ? reply(200, 'first') : second.answer));
  const { result, rerender } = load('/first');
  await waitFor(() => expect(result.current.data).toBe('first'));

  rerender({ address: '/second' });

  expect(result.current.data).toBeUndefined();
  expect(result.current.isLoading).toBe(true);
});

test('gives the error, and loads again after reload()', async () => {
  const again = holdAnswer();
  let requests = 0;
  fakeFetch(() => {
    requests += 1;
    return requests === 1 ? refusal(500, 'Something went wrong. Please try again.') : again.answer;
  });
  const { result } = load('/readings');
  await waitFor(() =>
    expect(result.current.error?.message).toBe('Something went wrong. Please try again.')
  );

  act(() => result.current.reload());
  expect(result.current.isLoading).toBe(true);
  expect(result.current.error).toBeUndefined();

  await act(async () => again.send(reply(200, 'data')));
  expect(result.current.data).toBe('data');
  expect(result.current.isLoading).toBe(false);
});
