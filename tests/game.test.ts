import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  assist,
  finish,
  match,
  position,
  loadProfile,
} from "../lib/game";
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
    [1015, 100, 25, 1, 1],
  );
  const next = match(win);
  assert.notEqual(next.id, p.id);
  assert.ok(Math.abs(next.rating - win.rating) < 10);
  assert.deepEqual(loadProfile(JSON.stringify(win)), win);
});
test("engine partial credit, retry protection, and hints", () => {
  const near = assist(initial, p, 0.4);
  assert.equal(finish(near, p).rating, 996);
  const miss = assist(initial, p);
  assert.equal(finish(assist(miss, p, 0.4), p).rating, 983);
  assert.equal(finish(miss, p).xp, 10);
  assert.equal(loadProfile("{").rating, 1000);
});

import {
  progress,
  levelProgress,
  lapXP,
  xpAt,
  worlds,
  squareCost,
} from "../lib/trail";
test("XP carries across assisted hops, maps, and laps", () => {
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
