import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import { notePage } from '../usageEvents.js';

// Once for every page that is opened. Another day of the same page is not another view.
export function usePageViews() {
  const { pathname } = useLocation();
  const { usage } = useAuth();

  useEffect(() => {
    if (usage === 'on') notePage(pathname);
  }, [pathname, usage]);
}
