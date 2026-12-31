import { placementEnd, type Profile } from "./game";

// The final placement result sets the rating independently of the placement deltas.
// Undo a pending loss before walking back through completed results.
export function ratingHistory(s: Profile) {
  const values: number[] = [];
  const anchor = placementEnd(s);
  if (!anchor) return values;
  let rating = s.rating - (s.assisted ? s.penalty : 0);
  for (
    let i = s.history.length - 1;
    i >= anchor - 1 && values.length < 30;
    i--
  ) {
    values.push(rating);
    rating -= s.history[i].delta;
  }
  return values.reverse();
}
