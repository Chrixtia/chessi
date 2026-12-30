import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  assist,
  finish,
  match,
  position,
  loadProfile,
  solution,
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
  assert.equal(solution(p), "Qxf7+  Kd8  Qxd7#");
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
test("engine partial credit, retry protection, hints and skips", () => {
  const near = assist(initial, p, 0.4);
  assert.equal(finish(near, p).rating, 996);
  const miss = assist(initial, p);
  assert.equal(finish(assist(miss, p, 0.4), p).rating, 983);
  assert.equal(finish(miss, p).xp, 10);
  const skip = finish(near, p, true);
  assert.deepEqual(
    [skip.rating, skip.solved, skip.points, skip.xp],
    [983, 0, 0, 0],
  );
  assert.notEqual(match(skip).id, p.id);
  assert.equal(loadProfile("{").rating, 1000);
});
