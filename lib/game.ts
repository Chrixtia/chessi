import { Chess } from "chess.js";
import puzzles from "./puzzles.json";
export type Puzzle = (typeof puzzles)[number];
const byId = new Map(puzzles.map((p) => [p.id, p]));
export type Result = {
  evaluation?: string;
  id: string;
  seconds?: number;
  puzzleRating?: number;
  mistakes?: number;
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
  attempt?: {
    id: string;
    elapsed: number;
    since?: number;
    mistakes: number;
    hints?: number;
  };
  owned?: string[];
  pawn?: string;
  engineChecks?: number;
  closeMoves?: number;
  evaluation?: string;
};
export const initial: Profile = base;
export function match(player: Profile) {
  const active = player.attempt && byId.get(player.attempt.id);
  if (active) return active;
  if (!player.history.length) return puzzles[0];
  const seen = new Set(
    player.history
      .slice(player.history.length - (player.history.length % puzzles.length))
      .map((r) => r.id),
  );
  // A pass on the last puzzle of a cycle must also advance.
  if (!seen.size && player.history.at(-1)?.outcome === "skipped")
    seen.add(player.history.at(-1)!.id);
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
export function expectedScore(player: number, puzzle: number) {
  return 1 / (1 + 10 ** ((puzzle - player) / 400));
}

// Only the solver's turns run the clock. Persist the running timestamp so
// reloading a difficult position cannot reset elapsed time or change puzzles.
export function elapsedMs(s: Profile, now: number) {
  const a = s.attempt;
  return a ? a.elapsed + Math.max(0, now - (a.since ?? now)) : 0;
}
export function clock(
  s: Profile,
  p: Puzzle,
  running: boolean,
  now: number,
): Profile {
  return {
    ...s,
    attempt: {
      id: p.id,
      elapsed: elapsedMs(s, now),
      since: running ? now : undefined,
      mistakes: s.attempt?.mistakes ?? 0,
      hints: s.attempt?.hints ?? 0,
    },
  };
}

export function assist(
  s: Profile,
  p: Puzzle,
  credit = 0,
  hint = false,
): Profile {
  const expected = expectedScore(s.rating, p.rating);
  const loss =
    hint && s.assisted ? 0 : Math.max(1, Math.round(32 * (expected - credit)));
  const attempt = s.attempt ?? { id: p.id, elapsed: 0, mistakes: 0 };
  return {
    ...s,
    rating: s.rating - loss,
    assisted: true,
    penalty: s.penalty - loss,
    streak: 0,
    attempt: {
      ...attempt,
      mistakes: attempt.mistakes + Number(!hint),
      hints: (attempt.hints ?? 0) + Number(hint),
    },
  };
}
export function finish(s: Profile, p: Puzzle): Profile {
  const clean = !s.assisted;
  const seconds = Math.ceil((s.attempt?.elapsed ?? 0) / 1000);
  const par = 15 * (p.moves.length / 2);
  const speed = Math.max(0.6, Math.sqrt(par / Math.max(par, seconds)));
  const expected = expectedScore(s.rating - s.penalty, p.rating);
  const gain = clean ? Math.max(1, Math.round(32 * (1 - expected) * speed)) : 0;
  // Difficulty in 5% bands keeps rewards stable for near-equal pairings.
  const factor = (Math.round((1.5 - expected) * 20) / 20) * speed;
  const points = Math.round((clean ? 20 + Math.min(s.streak, 10) : 5) * factor);
  const xp = Math.round((clean ? 25 : 10) * factor);
  return recordResult(s, p, {
    outcome: clean ? "clean" : "assisted",
    points,
    xp,
    gain,
  });
}

export function canPass(s: Profile, p: Puzzle) {
  return s.attempt?.id === p.id && (s.attempt.hints ?? 0) >= 2;
}

export function passPuzzle(s: Profile, p: Puzzle, now: number): Profile {
  if (!canPass(s, p)) return s;
  return recordResult(clock(s, p, false, now), p, {
    outcome: "skipped",
    points: 0,
    xp: 0,
    gain: 0,
  });
}

function recordResult(
  s: Profile,
  p: Puzzle,
  {
    outcome,
    points,
    xp,
    gain,
  }: Pick<Result, "outcome" | "points" | "xp"> & { gain: number },
): Profile {
  const { attempt, evaluation, ...player } = s;
  const result: Result = {
    id: p.id,
    seconds: Math.ceil((attempt?.elapsed ?? 0) / 1000),
    puzzleRating: p.rating,
    mistakes: attempt?.mistakes ?? 0,
    ...(evaluation ? { evaluation } : {}),
    outcome,
    points,
    xp,
    delta: gain + s.penalty,
  };
  return {
    ...player,
    rating: s.rating + gain,
    points: s.points + points,
    xp: s.xp + xp,
    solved: s.solved + Number(outcome !== "skipped"),
    streak: outcome === "clean" ? s.streak + 1 : 0,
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
    ) {
      if (
        p.attempt &&
        (!byId.has(p.attempt.id) ||
          !Number.isFinite(p.attempt.elapsed) ||
          !Number.isInteger(p.attempt.mistakes) ||
          (p.attempt.since !== undefined && !Number.isFinite(p.attempt.since)))
      )
        delete p.attempt;
      if (!Array.isArray(p.owned)) delete p.owned;
      // Older saves deferred the first loss until the puzzle was finished.
      if (p.assisted && !p.attempt) {
        p.attempt = { id: match(p).id, elapsed: 0, mistakes: 0 };
        p.rating += p.penalty;
      }
      return p;
    }
  } catch {}
  return initial;
}
