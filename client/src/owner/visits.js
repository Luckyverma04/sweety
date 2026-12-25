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
  return describeSeconds((new Date(visit[0].at) - new Date(visit.at(-1).at)) / 1000);
}

export function describeSeconds(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return 'Less than a minute';
  if (minutes < 60) return `About ${minutes} min`;
  const rest = minutes % 60;
  return `About ${(minutes - rest) / 60} h${rest ? ` ${rest} min` : ''}`;
}
