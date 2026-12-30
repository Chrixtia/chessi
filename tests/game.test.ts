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

import { progress } from "../lib/trail";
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
  assert.deepEqual(progress(7500), {
    step: 300,
    world: 0,
    stage: 0,
    remainder: 0,
    lap: 1,
  });
});
