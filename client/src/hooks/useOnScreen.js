import { useEffect, useRef } from 'react';

// .current is false once the component has left the page. A slow save checks it first, so it cannot
// pull the person back from another day or page.
export function useOnScreen() {
  const isOnScreen = useRef(false);

  useEffect(() => {
    isOnScreen.current = true;
    return () => {
      isOnScreen.current = false;
    };
  }, []);

  return isOnScreen;
}
