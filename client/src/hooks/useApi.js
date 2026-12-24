import { useEffect, useState } from 'react';
import { api } from '../api.js';

// Loads one address of the API, and again when the address changes or after reload().
export function useApi(path) {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState({});

  useEffect(() => {
    // Only the last question counts. A late answer to an older one is dropped.
    let isCurrent = true;
    api(path)
      .then((data) => isCurrent && setAnswer({ path, attempt, data }))
      .catch((error) => isCurrent && setAnswer({ path, attempt, error }));
    return () => {
      isCurrent = false;
    };
  }, [path, attempt]);

  // An answer remembers its question, so the readings of one day never show on another day.
  const isSamePath = answer.path === path;
  const isLoading = !isSamePath || answer.attempt !== attempt;
  return {
    // During a reload the old data stays, so the page does not blink.
    data: isSamePath ? answer.data : undefined,
    error: isLoading ? undefined : answer.error,
    isLoading,
    reload: () => setAttempt((count) => count + 1),
  };
}
