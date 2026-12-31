import { Chess } from "chess.js";
import puzzles from "./puzzles.json";
import { hasPuzzle, lookup, closest, loadPack, packSize } from "./catalog";
export type Puzzle = (typeof puzzles)[number];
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
  placementSeed?: number;
  placementEnd?: number;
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
function playedIds(player: Profile) {
  const seen = new Set(
    player.history
      .slice(player.history.length - (player.history.length % packSize()))
      .map((r) => r.id),
  );
  // Do not immediately repeat the final puzzle of a cycle.
  if (!seen.size && player.history.length) seen.add(player.history.at(-1)!.id);
  return seen;
}

function starterMatch(target: number, seen: Set<string>) {
  let best: Puzzle | undefined;
  for (const p of puzzles) {
    if (seen.has(p.id)) continue;
    if (!best || Math.abs(p.rating - target) < Math.abs(best.rating - target))
      best = p;
  }
  return best;
}

// Placement and active attempts need no additional download.
export function match(player: Profile) {
  const active = player.attempt && lookup(player.attempt.id);
  if (active) return active;
  const target = player.rating;
  const seen = playedIds(player);
  const best = starterMatch(target, seen);
  if (!best) throw Error("No unseen starter puzzle");
  if (placementEnd(player)) return best;
  // Sample close to the predicted rating. Keep the draw stable across a
  // refresh, even before the first move has started the puzzle clock.
  const distance = Math.abs(best.rating - target) + 25;
  const candidates = puzzles.filter(
    (p) => !seen.has(p.id) && Math.abs(p.rating - target) <= distance,
  );
  const draw = (player.placementSeed ?? 0) + player.history.length * 31;
  return candidates[draw % candidates.length];
}
export async function draw(player: Profile): Promise<Puzzle> {
  if (!placementEnd(player) || player.attempt) return match(player);
  await loadPack();
  const seen = playedIds(player);
  const best = await closest(
    player.rating,
    seen,
    starterMatch(player.rating, seen),
  );
  if (!best) throw Error("No unseen puzzle available");
  return best;
}

export function position(p: Puzzle, index: number) {
  const game = new Chess(p.fen);
  for (const move of p.moves.slice(0, index)) game.move(move);
  return game;
}
export function expectedScore(player: number, puzzle: number) {
  return 1 / (1 + 10 ** ((puzzle - player) / 400));
}

const minRating = 100;
export const placementSize = 5;

// Keep the original chart anchor for players who finished adaptive placement.
export function placementEnd(s: Profile) {
  return (
    s.placementEnd || (s.history.length >= placementSize ? placementSize : 0)
  );
}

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

function predict(history: Result[], puzzleRating: number, solved: boolean) {
  const results = history.map((r) => ({
    rating: r.puzzleRating ?? lookup(r.id)!.rating,
    solved: r.outcome === "clean",
  }));
  results.push({ rating: puzzleRating, solved });
  // Weight candidate ratings by the likelihood of every placement outcome.
  // A broad prior keeps all-win and all-loss records finite.
  let mass = 0,
    sum = 0;
  for (let elo = minRating; elo <= 3000; elo += 25) {
    let weight = Math.exp(-0.5 * ((elo - initial.rating) / 550) ** 2);
    for (const result of results) {
      const chance = expectedScore(elo, result.rating);
      weight *= result.solved ? chance : 1 - chance;
    }
    mass += weight;
    sum += elo * weight;
  }
  return Math.round(sum / mass);
}

function rate(s: Profile, p: Puzzle, score: 0 | 1) {
  if (!placementEnd(s)) {
    const estimate = predict(s.history, p.rating, score === 1);
    // An older save may start outside the model's range.
    return score ? Math.max(s.rating, estimate) : Math.min(s.rating, estimate);
  }
  // Price the upset identically for either side by taking the loser's
  // pre-game win probability. A 50/50 result moves either way by five.
  const upset = score
    ? expectedScore(p.rating, s.rating)
    : expectedScore(s.rating, p.rating);
  const step = 2 + Math.round(5 * upset);
  return Math.max(minRating, s.rating + (score ? step : -step));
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
  const rating = failed ? rate(s, p, 0) : s.rating;
  return {
    ...s,
    rating,
    assisted: !attempt.practice,
    penalty: failed ? rating - s.rating : s.penalty,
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
  const rating = s.assisted ? s.rating : rate(s, p, clean ? 1 : 0);
  const seconds = Math.ceil((attempt?.elapsed ?? 0) / 1000);
  const par = 15 * (p.moves.length / 2);
  const speed = Math.max(0.6, Math.sqrt(par / Math.max(par, seconds)));
  const expected = expectedScore(s.rating, p.rating);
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
    delta: s.assisted ? s.penalty : rating - s.rating,
  };
  if (!placementEnd(s) && s.history.length + 1 === placementSize)
    player.placementEnd = placementSize;
  return {
    ...player,
    rating,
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
  if (!raw)
    return { ...initial, placementSeed: Math.floor(Math.random() * 1_000_000) };
  try {
    const p = JSON.parse(raw);
    if (
      Object.keys(initial).every(
        (k) => typeof p[k] === typeof initial[k as keyof Profile],
      ) &&
      Array.isArray(p.history) &&
      p.history.every(
        (r: Result) =>
          hasPuzzle(r.id) &&
          (r.puzzleRating === undefined ||
            (Number.isFinite(r.puzzleRating) &&
              r.puzzleRating >= 0 &&
              r.puzzleRating <= 4000)),
      )
    ) {
      if (
        p.attempt &&
        (!hasPuzzle(p.attempt.id) ||
          !Number.isFinite(p.attempt.elapsed) ||
          !Number.isInteger(p.attempt.mistakes) ||
          (p.attempt.since !== undefined && !Number.isFinite(p.attempt.since)))
      )
        delete p.attempt;
      if (p.attempt) {
        const a = p.attempt;
        const puzzle = lookup(a.id)!;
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
        !Number.isSafeInteger(p.placementSeed) ||
        p.placementSeed < 0 ||
        p.placementSeed >= 1_000_000
      )
        delete p.placementSeed;
      if (
        !Number.isInteger(p.placementEnd) ||
        p.placementEnd < 0 ||
        (p.placementEnd === 0 && p.history.length >= 10) ||
        p.placementEnd > Math.min(10, p.history.length) ||
        (p.placementEnd > 0 && p.placementEnd < 4)
      )
        delete p.placementEnd;
      // Earlier builds stored a provisional estimate alongside a second
      // rating with tiny deltas. Reconcile only unfinished placements.
      if (
        Number.isSafeInteger(p.estimate) &&
        (p.placementEnd === 0 || !placementEnd(p))
      ) {
        let rating = initial.rating;
        const history: Result[] = p.history;
        for (const [i, result] of history.entries()) {
          const value = predict(
            history.slice(0, i),
            result.puzzleRating ?? lookup(result.id)!.rating,
            result.outcome === "clean",
          );
          result.delta = value - rating;
          rating = value;
        }
        if (p.assisted && p.attempt && !p.attempt.practice) {
          p.penalty =
            predict(history, lookup(p.attempt.id)!.rating, false) - rating;
          rating += p.penalty;
        }
        p.rating = rating;
      }
      if (p.placementEnd === 0 && p.history.length >= placementSize)
        p.placementEnd = p.history.length;
      delete p.estimate;
      delete p.deviation;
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
