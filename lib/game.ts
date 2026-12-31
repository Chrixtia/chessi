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
  // Assisted and skipped remain readable in older histories.
  outcome: "clean" | "failed" | "assisted" | "skipped";
  passed?: boolean;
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
  estimate?: number;
  deviation?: number;
  attempt?: {
    practice?: boolean;
    id: string;
    elapsed: number;
    since?: number;
    mistakes: number;
    hints?: number;
    // Odd indices are solver turns. Never resume on an opponent move.
    turn?: number;
    hint?: "idea" | "move";
    flipped?: boolean;
  };
  owned?: string[];
  pawn?: string;
  pieces?: string;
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
  // Do not immediately repeat the final puzzle of a cycle.
  if (!seen.size) seen.add(player.history.at(-1)!.id);
  // Probe harder puzzles while placement has only wins. A loss or the end
  // of placement brings matchmaking back to the current estimate.
  const probe =
    player.history.length < placementSize &&
    player.streak === player.history.length;
  const target = (player.estimate ?? player.rating) + (probe ? 350 : 0);
  let best: Puzzle | undefined;
  for (const p of puzzles) {
    if (seen.has(p.id)) continue;
    if (!best || Math.abs(p.rating - target) < Math.abs(best.rating - target))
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

export const placementSize = 5;
const q = Math.LN10 / 400;
const minRating = 100;
const minDeviation = 75;
const maxDeviation = 350;

function rate(s: Profile, p: Puzzle, score: 0 | 1) {
  const player = s.estimate ?? s.rating;
  // Price the upset identically for either side by taking the loser's
  // pre-game win probability. A 50/50 result moves either way by five.
  const upset = score
    ? expectedScore(p.rating, player)
    : expectedScore(player, p.rating);
  const step = 2 + Math.round(5 * upset);
  const rating = Math.max(minRating, s.rating + (score ? step : -step));
  if (s.history.length >= placementSize) return { rating };

  // Glicko runs separately for the five placement puzzles. Its estimate
  // guides matchmaking and sets the starting rating only after puzzle five.
  const expected = expectedScore(player, p.rating);
  const prior = s.deviation ?? maxDeviation;
  const variance = 1 / (1 / prior ** 2 + q ** 2 * expected * (1 - expected));
  const deviation = Math.max(minDeviation, Math.sqrt(variance));
  const estimate = Math.max(
    minRating,
    player + Math.round(q * variance * (score - expected)),
  );
  return { rating, estimate, deviation };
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
      ...s.attempt,
      id: p.id,
      elapsed: elapsedMs(s, now),
      since: running ? now : undefined,
      mistakes: s.attempt?.mistakes ?? 0,
      hints: s.attempt?.hints ?? 0,
    },
  };
}

export function retry(s: Profile, p: Puzzle): Profile {
  if (s.attempt || s.history.at(-1)?.id !== p.id) return s;
  return {
    ...s,
    attempt: { id: p.id, elapsed: 0, mistakes: 0, practice: true },
  };
}

export function assist(s: Profile, p: Puzzle, hint = false): Profile {
  const attempt = s.attempt ?? { id: p.id, elapsed: 0, mistakes: 0 };
  const failed = !attempt.practice && !s.assisted;
  const update = failed ? rate(s, p, 0) : undefined;
  return {
    ...s,
    ...update,
    assisted: !attempt.practice,
    penalty: update ? update.rating - s.rating : s.penalty,
    streak: failed ? 0 : s.streak,
    attempt: {
      ...attempt,
      mistakes: attempt.mistakes + Number(!hint),
      hints: (attempt.hints ?? 0) + Number(hint),
      hint: hint ? (attempt.hints ? "move" : "idea") : undefined,
    },
  };
}

export function canPass(s: Profile, p: Puzzle) {
  return s.attempt?.id === p.id && (s.attempt.hints ?? 0) >= 2;
}

export function passPuzzle(s: Profile, p: Puzzle, now: number): Profile {
  if (!canPass(s, p)) return s;
  return recordResult(clock(s, p, false, now), p, true);
}

export function finish(s: Profile, p: Puzzle): Profile {
  return recordResult(s, p, false);
}

function recordResult(s: Profile, p: Puzzle, passed: boolean): Profile {
  const { attempt, evaluation, ...player } = s;
  if (attempt?.practice) return player;

  const clean = !s.assisted && !passed;
  // A failed attempt was already rated at the first mistake or hint.
  const update = s.assisted ? undefined : rate(s, p, clean ? 1 : 0);
  const seconds = Math.ceil((attempt?.elapsed ?? 0) / 1000);
  const par = 15 * (p.moves.length / 2);
  const speed = Math.max(0.6, Math.sqrt(par / Math.max(par, seconds)));
  const expected = expectedScore(s.estimate ?? s.rating, p.rating);
  const factor = clean ? (Math.round((1.5 - expected) * 20) / 20) * speed : 0;
  const baseGems = 4 + Math.min(s.streak, 10) / 10;
  const points = clean
    ? Math.min(5, Math.max(3, Math.round(baseGems * factor)))
    : 0;
  const xp = Math.round(25 * factor);
  const result: Result = {
    id: p.id,
    seconds,
    puzzleRating: p.rating,
    mistakes: attempt?.mistakes ?? 0,
    ...(evaluation ? { evaluation } : {}),
    ...(passed ? { passed } : {}),
    outcome: clean ? "clean" : "failed",
    points,
    xp,
    delta: update ? update.rating - s.rating : s.penalty,
  };
  const rated = { ...player, ...update };
  if (s.history.length + 1 === placementSize && rated.estimate !== undefined) {
    rated.rating = rated.estimate;
    delete rated.estimate;
  }
  return {
    ...rated,
    points: s.points + points,
    xp: s.xp + xp,
    solved: s.solved + Number(clean),
    streak: clean ? s.streak + 1 : 0,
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
      if (p.attempt) {
        const a = p.attempt;
        const puzzle = byId.get(a.id)!;
        if (
          !Number.isInteger(a.turn) ||
          a.turn % 2 !== 1 ||
          a.turn >= puzzle.moves.length
        ) {
          delete a.turn;
        }
        if (a.hint !== "idea" && a.hint !== "move") delete a.hint;
      }
      if (
        !Number.isFinite(p.deviation) ||
        p.deviation < minDeviation ||
        p.deviation > maxDeviation
      )
        delete p.deviation;
      if (
        p.history.length >= placementSize ||
        !Number.isSafeInteger(p.estimate) ||
        p.estimate < minRating
      )
        delete p.estimate;
      if (!Array.isArray(p.owned)) delete p.owned;
      // Older saves deferred the first loss until the puzzle was finished.
      if (p.assisted && !p.attempt) {
        p.attempt = { id: match(p).id, elapsed: 0, mistakes: 0 };
        p.rating += p.penalty;
      }
      // Apply the floor during migration so a later loss cannot grant Elo.
      p.rating = Math.max(minRating, p.rating);
      return p;
    }
  } catch {}
  return initial;
}
