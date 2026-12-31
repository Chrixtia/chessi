import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { batchFor, loadPack, packSize, restorePuzzle } from "../lib/catalog";
import {
  clock,
  draw,
  finish,
  initial,
  loadProfile,
  match,
  position,
} from "../lib/game";
import starter from "../lib/puzzles.json";
import ranges from "../lib/ranges.json";

test("the million-puzzle catalog has unique boards, correct routing and resumable rated draws", async (t) => {
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    requests.push(url);
    return new Response(readFileSync("public" + url));
  });
  const original = match(initial);
  await loadPack();
  assert.equal(packSize(), 1_001_000);
  assert.deepEqual(await draw(initial), original);
  assert.deepEqual(requests, ["/tactics/index.gz"]);
  const ids = new Set(starter.map((p) => p.id));
  const boards = new Set(starter.map((p) => p.fen.split(" ")[0]));
  let last = 0;
  for (const [i, [low, high]] of ranges.entries()) {
    const lines = gunzipSync(readFileSync("public/tactics/" + i + ".gz"))
      .toString()
      .split("\n");
    assert.equal(lines.length, 10000);
    assert.equal(parseInt(lines[0], 10), low);
    assert.equal(parseInt(lines.at(-1)!, 10), high);
    for (const line of lines) {
      const [rating, id, fen] = line.split(",");
      assert.equal(batchFor(id), i);
      assert.ok(+rating >= last);
      last = +rating;
      ids.add(id);
      boards.add(fen.split(" ")[0]);
    }
  }
  assert.equal(ids.size, packSize());
  assert.equal(boards.size, packSize());
  let player = initial;
  for (let i = 0; i < 5; i++) player = finish(player, match(player));
  player = { ...player, rating: 1000 };
  const puzzle = await draw(player);
  assert.equal(puzzle.rating, 1000);
  assert.ok(!starter.some((p) => p.id === puzzle.id));
  assert.equal(requests.length, 2);
  position(puzzle, puzzle.moves.length);
  const save = JSON.stringify(clock(player, puzzle, true, 100));
  const won = finish(player, puzzle);
  assert.notEqual((await draw({ ...won, rating: 1000 })).id, puzzle.id);
  for (const rating of [500, 1400, 2200, 2700]) {
    const next = await draw({ ...won, rating });
    assert.equal(next.rating, rating);
    position(next, next.moves.length);
  }
  await restorePuzzle(puzzle.id);
  assert.deepEqual(match(loadProfile(save)), puzzle);
  assert.equal(requests.at(-1), requests[1]);
});
