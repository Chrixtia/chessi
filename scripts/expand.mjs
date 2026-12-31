// Supply the three Lichess CSVs listed in README.md.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { Chess } from "chess.js";
import starter from "../lib/puzzles.json" with { type: "json" };

const ids = new Set(),
  starts = new Set(),
  positions = new Set();
function include(id, fen, line) {
  const start = fen.split(" ")[0];
  if (ids.has(id) || starts.has(start)) return false;
  const moves = line.split(" ");
  if (moves.length < 2 || moves.length % 2 || moves.length > 8) return false;
  const board = new Chess(fen);
  board.move(moves[0]);
  const position = board.fen().split(" ")[0];
  if (positions.has(position)) return false;
  for (const move of moves.slice(1)) board.move(move);
  ids.add(id);
  starts.add(start);
  positions.add(position);
  return true;
}
for (const p of starter) {
  if (!include(p.id, p.fen, p.moves.join(" "))) throw Error(p.id);
}
const sources = ["opening", "middlegame", "endgame"].map((name) =>
  readFileSync(process.argv[2] + "/" + name + ".csv", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1),
);
const rows = [];
for (let i = 0; rows.length < 100000; i++) {
  if (sources.every((source) => !source[Math.floor(i / 3)]))
    throw Error("Insufficient puzzles");
  const row = sources[i % 3][Math.floor(i / 3)];
  if (!row) continue;
  const [id, fen, line, rating] = row.split(",");
  if (!/^\w{5}$/.test(id) || !(+rating > 0 && +rating <= 4000)) continue;
  if (include(id, fen, line)) rows.push([+rating, id, fen, line]);
}
rows.sort((a, b) => a[0] - b[0]);
writeFileSync(
  process.argv[2] + "/legacy.gz",
  gzipSync(rows.map((row) => row.join(",")).join("\n"), { level: 9 }),
);
console.log(ids.size, "unique puzzles verified");
