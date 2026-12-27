/** The Ethiopian clock starts at 6:00, so 8:30 AM is 2:30 and 7:30 PM is 1:30. Takes minutes from midnight. */
export function ethiopianClock(minutes: number): string {
  const hour = (Math.floor(minutes / 60) + 6) % 12 || 12;
  return `${hour}:${String(minutes % 60).padStart(2, "0")}`;
}
