/** Local-calendar date helpers for the browser-based practice tracker. */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getPreviousDateKey(dateKey: string): string {
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(dateKey);
  if (!match) throw new Error("Expected a local date in YYYY-MM-DD format.");

  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (getLocalDateKey(date) !== dateKey) {
    throw new Error("Expected a valid local calendar date.");
  }
  date.setDate(date.getDate() - 1);
  return getLocalDateKey(date);
}

export function isPracticeStreakActive(lastPracticeDay: string | null, today: string): boolean {
  return Boolean(lastPracticeDay) &&
    (lastPracticeDay === today || lastPracticeDay === getPreviousDateKey(today));
}

export function getUpdatedPracticeStreak(
  lastPracticeDay: string | null,
  currentStreak: number,
  today: string,
): number {
  if (lastPracticeDay === today) return Math.max(1, currentStreak);
  if (lastPracticeDay === getPreviousDateKey(today)) return Math.max(1, currentStreak) + 1;
  return 1;
}
