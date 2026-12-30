export const newYearDays = 7;

// Use local calendar days, including all of January 7.
export function celebrationYear(date: Date) {
  return date.getMonth() === 0 && date.getDate() <= newYearDays
    ? date.getFullYear()
    : null;
}
