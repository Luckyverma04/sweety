import { useSearchParams } from 'react-router-dom';

// The filters of a page are in its address, so Back and a reload keep them.
export function useFilters() {
  const [params, setParams] = useSearchParams();
  function set(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
  }
  return { params, set, query: params.size > 0 ? `?${params}` : '' };
}
