// hour is 0 to 23 in the time zone of the app, as the server sends it. An older server sends none.
export function getGreeting(hour) {
  if (hour === null || hour === undefined) return 'Hello';
  if (hour >= 4 && hour <= 11) return 'Good morning';
  if (hour >= 12 && hour <= 16) return 'Good afternoon';
  return 'Good evening';
}

// Where the sun stands on the arc of the Dashboard: behind the moment of the present time, from
// -3 for the first moment to 3 for the fourth. It is decoration and says nothing in words.
export function getSunStep(hour) {
  if (hour >= 4 && hour <= 9) return -3;
  if (hour >= 10 && hour <= 12) return -1;
  if (hour >= 13 && hour <= 18) return 1;
  return 3;
}
