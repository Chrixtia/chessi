import { placementSize, type Profile } from "./game";

// The fifth result sets the rating independently of the placement deltas.
// Undo a pending loss before walking back through completed results.
export function ratingHistory(s: Profile) {
  const values: number[] = [];
  let rating = s.rating - (s.assisted ? s.penalty : 0);
  for (
    let i = s.history.length - 1;
    i >= placementSize - 1 && values.length < 30;
    i--
  ) {
    values.push(rating);
    rating -= s.history[i].delta;
  }
  return values.reverse();
}
