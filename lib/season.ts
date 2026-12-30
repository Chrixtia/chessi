// Local calendar dates, including the whole of January 7.
export function celebrationYear(date: Date) {
  if (date.getMonth() === 11 && date.getDate() >= 30)
    return date.getFullYear() + 1;
  if (date.getMonth() === 0 && date.getDate() <= 7) return date.getFullYear();
  return null;
}
