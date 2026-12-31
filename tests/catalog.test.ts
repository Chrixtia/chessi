import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { indexPack, packSize } from "../lib/catalog";
import {
  clock,
  finish,
  initial,
  loadProfile,
  match,
  position,
} from "../lib/game";
import starter from "../lib/puzzles.json";

test("the full pack selects unseen rated puzzles and resumes the exact board", async () => {
  const data = readFileSync("public/tactics.gz");
  const original = match(initial);
  await indexPack(new Response(data));
  assert.equal(packSize(), 101000);
  assert.deepEqual(match(initial), original);
  const ids = new Set(starter.map((p) => p.id));
  const boards = new Set(starter.map((p) => p.fen.split(" ")[0]));
  for (const line of gunzipSync(data).toString().split("\n")) {
    const [, id, fen] = line.split(",");
    ids.add(id);
    boards.add(fen.split(" ")[0]);
  }
  assert.equal(ids.size, 101000);
  assert.equal(boards.size, 101000);
  let player = initial;
  for (let i = 0; i < 5; i++) player = finish(player, match(player));
  player = { ...player, rating: 1000 };
  const puzzle = match(player);
  assert.equal(puzzle.rating, 1000);
  assert.ok(!starter.some((p) => p.id === puzzle.id));
  position(puzzle, puzzle.moves.length);
  const saved = clock(player, puzzle, true, 100);
  assert.deepEqual(match(loadProfile(JSON.stringify(saved))), puzzle);
  assert.notEqual(match(finish(saved, puzzle)).id, puzzle.id);
});
