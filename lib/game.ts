import { Chess } from "chess.js";
import puzzles from "./puzzles.json";
export type Puzzle = (typeof puzzles)[number];
const byId = new Map(puzzles.map((p) => [p.id, p]));
export type Result = {
  evaluation?: string;
  id: string;
  outcome: "clean" | "assisted" | "skipped";
  delta: number;
  points: number;
  xp: number;
};
const base = {
  rating: 1000,
  points: 0,
  xp: 0,
  streak: 0,
  solved: 0,
  history: [] as Result[],
  assisted: false,
  penalty: 0,
};
export type Profile = typeof base & {
  engineChecks?: number;
  closeMoves?: number;
  evaluation?: string;
};
export const initial: Profile = base;
export function match(player: Profile) {
  if (!player.history.length) return puzzles[0];
  const seen = new Set(
    player.history
      .slice(player.history.length - (player.history.length % puzzles.length))
      .map((r) => r.id),
  );
  let best: Puzzle | undefined;
  for (const p of puzzles) {
    if (seen.has(p.id)) continue;
    if (
      !best ||
      Math.abs(p.rating - player.rating) < Math.abs(best.rating - player.rating)
    )
      best = p;
  }
  return best!;
}
export function position(p: Puzzle, index: number) {
  const game = new Chess(p.fen);
  for (const move of p.moves.slice(0, index)) game.move(move);
  return game;
}
export function ratingDelta(player: number, puzzle: number, score: number) {
  return Math.round(32 * (score - 1 / (1 + 10 ** ((puzzle - player) / 400))));
}
// Rate each puzzle once. Hints or retries cannot restore a clean result.
export function assist(s: Profile, p: Puzzle, credit = 0): Profile {
  if (s.assisted) return s;
  const penalty = Math.min(0, ratingDelta(s.rating, p.rating, credit));
  return { ...s, assisted: true, penalty, streak: 0 };
}
export function finish(s: Profile, p: Puzzle): Profile {
  const clean = !s.assisted;
  const streak = clean ? s.streak + 1 : 0;
  const delta = clean ? ratingDelta(s.rating, p.rating, 1) : s.penalty;
  const points = clean ? 100 + Math.min(streak - 1, 10) * 5 : 25;
  const xp = clean ? 25 : 10;
  const result: Result = {
    id: p.id,
    ...(s.evaluation ? { evaluation: s.evaluation } : {}),
    outcome: clean ? "clean" : "assisted",
    points,
    xp,
    delta,
  };
  return {
    engineChecks: s.engineChecks ?? 0,
    closeMoves: s.closeMoves ?? 0,
    rating: s.rating + delta,
    points: s.points + points,
    xp: s.xp + xp,
    solved: s.solved + 1,
    streak,
    assisted: false,
    penalty: 0,
    history: [...s.history, result],
  };
}

export function loadProfile(raw: string | null): Profile {
  if (!raw) return initial;
  try {
    const p = JSON.parse(raw);
    if (
      Object.keys(initial).every(
        (k) => typeof p[k] === typeof initial[k as keyof Profile],
      ) &&
      Array.isArray(p.history) &&
      p.history.every((r: Result) => byId.has(r.id))
    )
      return p;
  } catch {}
  return initial;
}
