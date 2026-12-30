export const newYearStart = 30;
export const newYearDays = 7;

// December celebrates the incoming year. Dates follow the device's clock.
export function celebrationYear(date: Date) {
  if (date.getMonth() === 11 && date.getDate() >= newYearStart)
    return date.getFullYear() + 1;
  return date.getMonth() === 0 && date.getDate() <= newYearDays
    ? date.getFullYear()
    : null;
}
