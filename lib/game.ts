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
  placementSeed?: number;
  placementEnd?: number;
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
  const seen = new Set(
    player.history
      .slice(player.history.length - (player.history.length % puzzles.length))
      .map((r) => r.id),
  );
  // Do not immediately repeat the final puzzle of a cycle.
  if (!seen.size && player.history.length) seen.add(player.history.at(-1)!.id);
  const target = player.estimate ?? player.rating;
  let best: Puzzle | undefined;
  for (const p of puzzles) {
    if (seen.has(p.id)) continue;
    if (!best || Math.abs(p.rating - target) < Math.abs(best.rating - target))
      best = p;
  }
  if (placementEnd(player)) return best!;
  // Sample close to the predicted rating. Keep the draw stable across a
  // refresh, even before the first move has started the puzzle clock.
  const distance = Math.abs(best!.rating - target) + 25;
  const candidates = puzzles.filter(
    (p) => !seen.has(p.id) && Math.abs(p.rating - target) <= distance,
  );
  const draw = (player.placementSeed ?? 0) + player.history.length * 31;
  return candidates[draw % candidates.length];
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
export const maxPlacement = 10;
const minPlacement = 4;

// Old profiles completed placement after exactly five attempts. Zero marks
// an adaptive placement in progress, including those lasting past five.
export function placementEnd(s: Profile) {
  return s.placementEnd ?? (s.history.length >= 5 ? 5 : 0);
}

function predict(s: Profile, puzzle: Puzzle, score: number) {
  const results = s.history.map((r) => ({
    rating: r.puzzleRating ?? byId.get(r.id)!.rating,
    solved: r.outcome === "clean",
  }));
  results.push({ rating: puzzle.rating, solved: score === 1 });
  // Evaluate the Elo likelihood on a 25-point grid. A broad prior keeps
  // all-win and all-loss records finite. Each result contributes once.
  let mass = 0,
    sum = 0,
    squares = 0;
  for (let elo = minRating; elo <= 3000; elo += 25) {
    let weight = Math.exp(-0.5 * ((elo - initial.rating) / 550) ** 2);
    for (const { rating, solved } of results) {
      const chance = expectedScore(elo, rating);
      weight *= solved ? chance : 1 - chance;
    }
    mass += weight;
    sum += elo * weight;
    squares += elo ** 2 * weight;
  }
  const mean = sum / mass;
  return {
    estimate: Math.round(mean),
    deviation: Math.sqrt(Math.max(0, squares / mass - mean ** 2)),
  };
}

function rate(s: Profile, p: Puzzle, score: 0 | 1) {
  const player = s.estimate ?? s.rating;
  // Price the upset identically for either side by taking the loser's
  // pre-game win probability. A 50/50 result moves either way by five.
  const upset = score
    ? expectedScore(p.rating, player)
    : expectedScore(player, p.rating);
  const step = 2 + Math.round(5 * upset);
  const rating = Math.max(minRating, s.rating + (score ? step : -step));
  if (placementEnd(s)) return { rating };
  return { rating, ...predict(s, p, score) };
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
  const rated: Profile = { ...player, ...update };
  const count = s.history.length + 1;
  if (!placementEnd(s)) {
    // Stop when the posterior fits within roughly one difficulty band.
    // Bound the session for players outside the puzzle pack's range.
    const confident =
      count >= minPlacement && (rated.deviation ?? Infinity) <= 165;
    rated.placementEnd = confident || count >= maxPlacement ? count : 0;
    if (rated.placementEnd) {
      rated.rating = rated.estimate ?? rated.rating;
      delete rated.estimate;
    }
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
          byId.has(r.id) &&
          (r.puzzleRating === undefined ||
            (Number.isFinite(r.puzzleRating) &&
              r.puzzleRating >= 0 &&
              r.puzzleRating <= 4000)),
      )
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
        !Number.isSafeInteger(p.placementSeed) ||
        p.placementSeed < 0 ||
        p.placementSeed >= 1_000_000
      )
        delete p.placementSeed;
      if (
        !Number.isInteger(p.placementEnd) ||
        (p.placementEnd === 0
          ? p.history.length >= maxPlacement
          : p.placementEnd < minPlacement ||
            p.placementEnd > Math.min(maxPlacement, p.history.length))
      )
        delete p.placementEnd;
      if (
        !Number.isFinite(p.deviation) ||
        p.deviation <= 0 ||
        p.deviation > 550
      )
        delete p.deviation;
      if (
        placementEnd(p) ||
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
