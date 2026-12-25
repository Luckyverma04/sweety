// The address of the entries, with the filters of the page. userId: of one person only.
export function activityQuery(params, userId) {
  const query = new URLSearchParams(params);
  if (userId) query.set('user', userId);
  return `/events?${query}`;
}
