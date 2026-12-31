import test from "node:test";
import assert from "node:assert/strict";
import { celebrationYear } from "../lib/season";
import { ratingHistory } from "../lib/ratings";
import {
  initial,
  placementEnd,
  match,
  assist,
  finish,
  retry,
} from "../lib/game";
import { catalog, purchase, type Item } from "../lib/shop";

test("New Year follows local time until midnight after January 7", () => {
  for (const y of [2026, 2027]) {
    assert.equal(celebrationYear(new Date(y, 11, 29, 23, 59, 59)), null);
    assert.equal(celebrationYear(new Date(y, 11, 30)), y + 1);
    assert.equal(celebrationYear(new Date(y, 11, 31, 23, 59, 59)), y + 1);
    for (let day = 1; day <= 7; day++)
      assert.equal(celebrationYear(new Date(y + 1, 0, day)), y + 1);
    assert.equal(
      celebrationYear(new Date(y + 1, 0, 7, 23, 59, 59, 999)),
      y + 1,
    );
    assert.equal(celebrationYear(new Date(y + 1, 0, 8)), null);
  }
});

test("Elo series anchors on placement and excludes pending losses and practice", () => {
  let s = initial;
  const actual: number[] = [];
  for (let i = 1; i < 43; i++) {
    const puzzle = match(s);
    if (i % 3 === 0) s = assist(s, puzzle, true);
    assert.deepEqual(ratingHistory(s), actual.slice(-30));
    s = finish(s, puzzle);
    if (placementEnd(s)) actual.push(s.rating);
    assert.deepEqual(
      ratingHistory(finish(retry(s, puzzle), puzzle)),
      actual.slice(-30),
    );
  }
});

test("all style purchases require enough gems and charge once", () => {
  for (const name of Object.keys(catalog) as Item[]) {
    const points = catalog[name].cost;
    const poor = { ...initial, points: points - 1 };
    assert.equal(purchase(poor, name), poor);
    const bought = purchase({ ...initial, points }, name);
    assert.equal(bought.points, 0);
    const rich = { ...bought, points: 1000 };
    assert.equal(purchase(rich, name), rich);
  }
});
