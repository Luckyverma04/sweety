import { useSearchParams } from 'react-router-dom';

// The filters of a page are in its address, so Back and a reload keep them.
export function useFilters() {
  const [params, setParams] = useSearchParams();
  // changes is { name: value }. An empty value takes the name out of the address.
  function setAll(changes) {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next);
  }
  const set = (name, value) => setAll({ [name]: value });
  return { params, set, setAll, query: params.size > 0 ? `?${params}` : '' };
}
