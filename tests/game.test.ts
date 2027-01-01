import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  assist,
  retry,
  placementEnd,
  placementSize,
  clock,
  expectedScore,
  finish,
  canPass,
  passPuzzle,
  match,
  position,
  loadProfile,
} from "../lib/game";
import { purchase } from "../lib/shop";
import puzzles from "../lib/puzzles.json";

test("all unique tactics have legal moves ending on the player turn", () => {
  assert.equal(new Set(puzzles.map((p) => p.id)).size, 1000);
  for (const p of puzzles) {
    assert.ok(p.moves.length >= 2 && p.moves.length % 2 === 0);
    position(p, p.moves.length);
  }
});
const p = match(initial);
test("first puzzle and clean rewards", () => {
  const win = finish(initial, p);
  assert.deepEqual(
    [win.rating, win.points, win.xp, win.streak, win.solved],
    [1378, 4, 25, 1, 1],
  );
  const next = match(win);
  assert.notEqual(next.id, p.id);
  assert.ok(Math.abs(next.rating - win.rating) <= 30);
  assert.deepEqual(loadProfile(JSON.stringify(win)), win);
});
test("placement varies the draw, tracks predicted Elo and survives reloads", () => {
  const openings = new Set<string>();
  for (let seed = 0; seed < 12; seed++) {
    let player: typeof initial = { ...initial, placementSeed: seed };
    openings.add(match(player).id);
    const seen = new Set<string>();
    while (!placementEnd(player)) {
      const target = player.rating;
      const puzzle = match(player);
      const best = Math.min(
        ...puzzles
          .filter((p) => !seen.has(p.id))
          .map((p) => Math.abs(p.rating - target)),
      );
      assert.ok(Math.abs(puzzle.rating - target) <= best + 25);
      assert.equal(match(loadProfile(JSON.stringify(player))).id, puzzle.id);
      assert.ok(!seen.has(puzzle.id));
      seen.add(puzzle.id);
      const win = seed % 3 === 0 || (seed % 3 === 1 && seen.size % 2 === 1);
      const rated = finish(win ? player : assist(player, puzzle), puzzle);
      assert.ok(rated.history.length <= 5);
      assert.equal(rated.rating - player.rating, rated.history.at(-1)!.delta);
      player = loadProfile(JSON.stringify(rated));
      assert.deepEqual(player, rated);
    }
    assert.equal(player.history.length, 5);
    assert.equal(player.history.length, placementEnd(player));
    if (seed % 3 === 0) assert.ok(player.rating > 2100);
    if (seed % 3 === 2) assert.ok(player.rating < 600);
  }
  assert.ok(openings.size >= 10);
});

test("players placed on the old five-result system keep their starting Elo", () => {
  const history = puzzles.slice(0, 5).map(({ id }) => ({
    id,
    delta: 4,
    points: 4,
    xp: 25,
    outcome: "clean" as const,
  }));
  const player = loadProfile(
    JSON.stringify({ ...initial, rating: 1789, history }),
  );
  assert.equal(placementEnd(player), 5);
  const next = finish(player, match(player));
  assert.equal(next.rating, 1789 + next.history.at(-1)!.delta);
});

test("one loss survives mistakes, hints and reloads with no solve or rewards", () => {
  const miss = assist({ ...initial, streak: 3 }, p);
  assert.equal(miss.rating, 693);
  assert.equal(miss.streak, 0);
  const again = assist(loadProfile(JSON.stringify(miss)), p);
  assert.equal(match(again).id, p.id);
  const end = finish(assist(again, p, true), p);
  assert.equal(end.rating, miss.rating);
  assert.deepEqual([end.points, end.xp, end.solved, end.streak], [0, 0, 0, 0]);
  assert.equal(end.history[0].outcome, "failed");
  assert.equal(end.history[0].mistakes, 2);
  assert.equal(end.history[0].delta, -307);
  assert.equal(loadProfile("{").rating, 1000);
});

test("retry is unrated even across a reload, hint or pass", () => {
  for (const rated of [finish(initial, p), finish(assist(initial, p), p)]) {
    const practice = loadProfile(
      JSON.stringify(clock(retry(rated, p), p, true, 0)),
    );
    assert.equal(match(practice).id, p.id);
    assert.deepEqual(finish(practice, p), rated);
    const helped = assist(assist(assist(practice, p), p, true), p, true);
    assert.deepEqual(passPuzzle(helped, p, 5000), rated);
  }
});

test("Elo expectation, difficulty and speed scale actual awards", () => {
  assert.equal(expectedScore(1000, 1000), 0.5);
  assert.equal(expectedScore(1000, 1400), 1 / 11);
  const hard = { ...p, rating: 1400 };
  const easy = { ...p, rating: 800 };
  const fast = finish(initial, hard);
  const slow = finish(
    clock(clock(initial, hard, true, 0), hard, false, 120000),
    hard,
  );
  const lower = finish(initial, easy);
  assert.equal(fast.rating, slow.rating);
  for (const key of ["points", "xp"] as const) {
    assert.ok(fast[key] > slow[key]);
    assert.ok(fast[key] > lower[key]);
  }
  assert.ok(assist(initial, hard).rating > assist(initial, easy).rating);
  assert.ok(assist(initial, hard).rating < initial.rating);
  assert.ok(
    finish({ ...initial, rating: 1300 }, hard).history[0].delta <
      fast.history[0].delta,
  );
});
test("the clock counts solver turns across reloads and ignores reply time", () => {
  const started = clock(initial, p, true, 1000);
  const paused = clock(started, p, false, 8000);
  // Simulate an older build that stored a wall-clock start time.
  const legacy = clock(paused, p, true, 9000);
  const saved = loadProfile(JSON.stringify(legacy));
  const resumed = clock(saved, p, true, 50000);
  const won = finish(clock(resumed, p, false, 54000), p);
  assert.equal(won.history[0].seconds, 11);
  assert.equal(won.attempt, undefined);
  const old = loadProfile(
    JSON.stringify({ ...initial, assisted: true, penalty: -17 }),
  );
  assert.equal(old.rating, 983);
  assert.equal(finish(loadProfile(JSON.stringify(old)), p).rating, 983);
});
test("shop charges only once and never spends Elo or XP", () => {
  assert.equal(purchase(initial, "Jade"), initial);
  const win = finish({ ...initial, points: 180 }, p);
  const bought = purchase(win, "Jade");
  assert.equal(bought.points, 109);
  assert.equal(bought.rating, win.rating);
  assert.equal(bought.xp, win.xp);
  const another = finish(loadProfile(JSON.stringify(bought)), match(bought));
  assert.deepEqual(another.owned, ["Jade"]);
  assert.equal(purchase(another, "Jade"), another);
});

import {
  progress,
  levelProgress,
  lapXP,
  xpAt,
  worlds,
  squareCost,
} from "../lib/trail";
test("XP carries across partial hops, maps, and laps", () => {
  assert.equal(progress(20).stage, 0);
  assert.deepEqual(progress(30), {
    step: 1,
    world: 0,
    stage: 1,
    remainder: 5,
    lap: 0,
  });
  assert.equal(progress(495).world, 0);
  assert.deepEqual(progress(505), {
    step: 20,
    world: 1,
    stage: 0,
    remainder: 5,
    lap: 0,
  });
  assert.deepEqual(progress(18000), {
    step: 300,
    world: 0,
    stage: 0,
    remainder: 0,
    lap: 1,
  });
});

test("level costs grow across worlds and cap after the first lap", () => {
  assert.equal(lapXP, 18000);
  assert.equal(xpAt(2), 1100);
  for (const world of worlds.keys()) {
    for (let stage = 0; stage < 20; stage++) {
      const at = xpAt(world, stage);
      const step = 20 * world + stage;
      assert.equal(progress(at).step, step);
      if (at) assert.equal(progress(at - 1).step, step - 1);
      assert.equal(levelProgress(at).level, 1 + Math.floor(step / 4));
      assert.equal(levelProgress(at).required, 4 * squareCost(world));
    }
  }
  assert.deepEqual(levelProgress(17999), {
    level: 75,
    earned: 379,
    required: 380,
  });
  assert.equal(levelProgress(18000).level, 76);
  assert.equal(levelProgress(36001).level, 76);
});

test("lower awards preserve the streak cap, XP and earlier points", () => {
  const win = finish({ ...initial, points: 130, streak: 6 }, p);
  assert.equal(win.history[0].points, 5);
  assert.equal(win.points, 135);
  assert.equal(win.xp, 25);
  assert.equal(finish({ ...initial, streak: 50 }, p).points, 5);
  assert.equal(finish(assist(initial, p), p).points, 0);
});

test("only two hints unlock a pass, including across mistakes and reloads", () => {
  const player = { ...initial, points: 40, xp: 25, streak: 2, solved: 2 };
  const started = clock(player, p, true, 0);
  const first = assist(clock(started, p, false, 1000), p, true);
  assert.equal(passPuzzle(first, p, 1000), first);
  const retry = clock(assist(first, p), p, true, 1000);
  assert.equal(canPass(retry, p), false);
  const second = loadProfile(JSON.stringify(assist(retry, p, true)));
  assert.ok(canPass(second, p));
  assert.equal(second.rating, retry.rating);
  const passed = passPuzzle(second, p, 3500);
  assert.deepEqual(
    [passed.points, passed.xp, passed.solved, passed.streak, passed.rating],
    [40, 25, 2, 0, second.rating],
  );
  assert.equal(passed.history[0].outcome, "failed");
  assert.equal(passed.history[0].delta, second.rating - initial.rating);
  assert.equal(passed.history[0].seconds, 1);
  assert.equal(passed.history[0].mistakes, 1);
  assert.equal(passed.history[0].points, 0);
  assert.equal(passed.history[0].xp, 0);
  assert.equal(passed.assisted, false);
  assert.equal(passed.penalty, 0);
  assert.equal(passed.attempt, undefined);
  assert.notEqual(match(passed).id, p.id);
  assert.equal(passPuzzle(passed, p, 4500), passed);
});

test("a pass advances even when the puzzle pool resets", () => {
  // The first puzzle would be the closest match again at this rating.
  const player = { ...initial, rating: p.rating };
  const result = finish(player, p).history[0];
  const history = puzzles.slice(1).map(({ id }) => ({ ...result, id }));
  const last = {
    ...player,
    history,
    assisted: true,
    attempt: { id: p.id, elapsed: 0, mistakes: 0, hints: 2 },
  };
  assert.equal(match(last).id, p.id);
  assert.notEqual(match(passPuzzle(last, p, 1000)).id, p.id);
});

test("rating updates use 5 per even match and never go below the floor", () => {
  const veteran = {
    ...initial,
    rating: p.rating,
    history: Array(5).fill(finish(initial, p).history[0]),
  };
  assert.equal(finish(veteran, p).history.at(-1)!.delta, 5);
  assert.equal(finish(assist(veteran, p), p).history.at(-1)!.delta, -5);
  assert.equal(assist({ ...veteran, rating: 100 }, p).rating, 100);
});

test("placement results use the rating of each puzzle, not just the total wins", () => {
  function run(offset: number) {
    let s = initial;
    for (const win of [true, false, true, false, true]) {
      const puzzle = { ...match(s), rating: s.rating + offset };
      s = finish(win ? s : assist(s, puzzle), puzzle);
    }
    return s.rating;
  }
  assert.ok(run(150) > run(-150));
});

test("adaptive placement improves on a fixed opening sequence for a range of skills", () => {
  // Use the same simulated success thresholds for both schedules.
  function error(adaptive: boolean) {
    let total = 0;
    for (const skill of [600, 900, 1200, 1500, 1800, 2100, 2400]) {
      for (let run = 0; run < 12; run++) {
        let s: typeof initial = { ...initial, placementSeed: run };
        for (let i = 0; i < placementSize && !placementEnd(s); i++) {
          const puzzle = adaptive ? match(s) : puzzles[i];
          const threshold = ((run * 37 + i * 23) % 101) / 101;
          s = finish(
            expectedScore(skill, puzzle.rating) > threshold
              ? s
              : assist(s, puzzle),
            puzzle,
          );
        }
        total += Math.abs(skill - s.rating);
      }
    }
    return total;
  }
  assert.ok(error(true) < error(false));
});

test("a loss cannot raise a legacy rating below the new floor", () => {
  const old = loadProfile(JSON.stringify({ ...initial, rating: 70 }));
  assert.equal(old.rating, 100);
  const lost = finish(assist(old, p), p);
  assert.ok(lost.rating <= old.rating);
  assert.equal(lost.history[0].delta, 0);
});

test("Elo is symmetric and bounded for every rating gap and gems stay in range", () => {
  const history = Array(5).fill(finish(initial, p).history[0]);
  const player = { ...initial, rating: 1600, history };
  const changes = new Set<number>();
  const awards = new Set<number>();
  for (let gap = -1400; gap <= 1400; gap += 10) {
    const puzzle = { ...p, rating: 1600 + gap };
    const opposite = { ...p, rating: 1600 - gap };
    const win = finish(player, puzzle);
    const loss = assist(player, opposite);
    const delta = win.rating - player.rating;
    changes.add(delta);
    assert.equal(player.rating - loss.rating, delta);
    assert.equal(finish(loss, opposite).history.at(-1)!.delta, -delta);
    assert.equal(assist(loss, opposite, true).rating, loss.rating);
    for (const streak of [0, 5, 100]) {
      for (const elapsed of [0, 300000]) {
        const result = finish(
          { ...player, streak, attempt: { id: p.id, elapsed, mistakes: 0 } },
          puzzle,
        );
        awards.add(result.points);
        assert.equal(result.rating, win.rating);
      }
    }
  }
  assert.deepEqual([...changes], [2, 3, 4, 5, 6, 7]);
  assert.deepEqual([...awards].sort(), [3, 4, 5]);
});

test("a save resumes only on a legal solver turn and keeps the current hint", () => {
  const player = assist(initial, p, true);
  const load = (turn: number) =>
    loadProfile(
      JSON.stringify({
        ...player,
        attempt: { ...player.attempt, turn, flipped: true },
      }),
    );
  assert.equal(load(3).attempt?.turn, 3);
  assert.equal(load(3).attempt?.flipped, true);
  assert.equal(load(3).attempt?.hint, "idea");
  for (const turn of [-1, 0, 2, 3.5, p.moves.length + 1])
    assert.equal(load(turn).attempt?.turn, undefined);
});

test("all 32 placement paths recalculate immediately and settle after exactly five results", () => {
  for (let path = 0; path < 32; path++) {
    let player = initial;
    for (let index = 0; index < 5; index++) {
      const puzzle = match(player);
      const previous = player.rating;
      const solved = Boolean(path & (1 << index));
      if (!solved) {
        player = assist(player, puzzle);
        assert.ok(player.rating < previous - 7);
        assert.equal(player.rating, previous + player.penalty);
        assert.equal(placementEnd(player), 0);
        const reload = loadProfile(JSON.stringify(player));
        assert.equal(assist(reload, puzzle, true).rating, player.rating);
      }
      const completed = finish(player, puzzle);
      if (solved) assert.ok(completed.rating > previous + 7);
      else assert.equal(completed.rating, player.rating);
      assert.equal(
        completed.history.at(-1)!.delta,
        completed.rating - previous,
      );
      assert.equal(placementEnd(completed), index === 4 ? 5 : 0);
      player = loadProfile(JSON.stringify(completed));
    }
    const after = assist(player, match(player));
    assert.ok(after.penalty >= -7 && after.penalty <= -2);
  }
});

test("the fifth puzzle recalculates Elo for a mistake immediately and only once", () => {
  let s = initial;
  for (let i = 0; i < 4; i++) s = finish(s, match(s));
  const puzzle = match(s);
  const failed = assist(s, puzzle);
  assert.ok(s.rating - failed.rating > 100);
  assert.equal(placementEnd(failed), 0);
  const resumed = loadProfile(JSON.stringify(failed));
  const result = finish(assist(resumed, puzzle, true), puzzle);
  assert.equal(result.rating, failed.rating);
  assert.equal(placementEnd(result), 5);
  assert.equal(result.history.at(-1)!.delta, failed.rating - s.rating);
  const next = assist(result, match(result));
  assert.ok(next.penalty >= -7 && next.penalty <= -2);
});

test("migrate unfinished estimates and preserve completed variable placements", () => {
  const pending = assist(initial, p);
  const migrated = loadProfile(
    JSON.stringify({
      ...pending,
      estimate: 693,
      rating: 995,
      penalty: -5,
      deviation: 314,
    }),
  );
  assert.equal(migrated.rating, 693);
  assert.equal(migrated.penalty, -307);
  assert.deepEqual(loadProfile(JSON.stringify(migrated)), migrated);
  const win = finish(initial, p);
  const older = {
    ...win,
    history: Array(6).fill({ ...win.history[0], delta: 4 }),
    placementEnd: 0,
    rating: 1024,
    estimate: 1800,
  };
  const placed = loadProfile(JSON.stringify(older));
  assert.equal(placementEnd(placed), 6);
  assert.equal(
    placed.rating,
    1000 + placed.history.reduce((n, r) => n + r.delta, 0),
  );
  assert.deepEqual(loadProfile(JSON.stringify(placed)), placed);
  const existing = loadProfile(
    JSON.stringify({
      ...older,
      placementEnd: 6,
      estimate: undefined,
      rating: 2120,
    }),
  );
  assert.equal(existing.rating, 2120);
  assert.equal(placementEnd(existing), 6);
});

test("early completed placements keep their original graph anchor", () => {
  const history = Array(4).fill(finish(initial, p).history[0]);
  const placed = { ...initial, rating: 1789, placementEnd: 4, history };
  assert.deepEqual(
    loadProfile(JSON.stringify({ ...placed, deviation: 145 })),
    placed,
  );
  assert.ok(finish(placed, match(placed)).rating <= 1796);
});
