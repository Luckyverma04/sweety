import { createContext, useCallback, useContext, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { ownerApi } from './ownerApi.js';

// What every page of the console knows: confirmedUntil, timeZone, how often it was unlocked,
// and confirmed(), lock() and notify().
export const OwnerContext = createContext(null);

export function useOwner() {
  return useContext(OwnerContext);
}

// Like useApi, and it asks again after the console was locked and opened again.
export function useOwnerData(path) {
  const { unlocks } = useOwner();
  const send = useCallback(
    // The count of unlocks only makes a new function, so that useApi asks again.
    (address) => (unlocks >= 0 ? ownerApi(address) : undefined),
    [unlocks]
  );
  return useApi(path, send);
}

// A list with "Show more". name is its key in the answer, and getCursor(items) makes the query
// for the next page. A reload starts again with the first page.
export function useOwnerList(path, name, getCursor) {
  const { notify } = useOutletContext();
  const { data, error, reload } = useOwnerData(path);
  const [more, setMore] = useState({});
  const extra = more.after === data ? more : { items: [], hasMore: data?.hasMore };
  const items = data && [...data[name], ...(extra.items ?? [])];

  async function showMore() {
    const joint = path.includes('?') ? '&' : '?';
    try {
      const next = await ownerApi(`${path}${joint}${getCursor(items)}`);
      setMore({ after: data, items: [...(extra.items ?? []), ...next[name]], hasMore: next.hasMore });
    } catch (failure) {
      notify(failure.message, true);
    }
  }

  return { data, items, error, reload, showMore, hasMore: extra.hasMore };
}
