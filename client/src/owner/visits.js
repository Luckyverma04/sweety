// Entries of one person with less than 30 minutes between them are one visit.
const GAP = 30 * 60 * 1000;

// events are newest first, and so are the visits.
export function toVisits(events) {
  const visits = [];
  for (const event of events) {
    const visit = visits.at(-1);
    if (visit && new Date(visit.at(-1).at) - new Date(event.at) < GAP) visit.push(event);
    else visits.push([event]);
  }
  return visits;
}

export function describeLength(visit) {
  if (visit.length === 1) return 'One action';
  const minutes = Math.round((new Date(visit[0].at) - new Date(visit.at(-1).at)) / 60_000);
  return minutes < 1 ? 'Less than a minute' : `About ${minutes} min`;
}
