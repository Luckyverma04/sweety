import { createContext, useCallback, useContext } from 'react';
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
