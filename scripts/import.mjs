// Run with a directory containing the five CC0 puzzle files (see README).
import { readFileSync, writeFileSync } from "node:fs";
import { Chess } from "chess.js";
const pool = [];
for (const name of ["easiest", "easier", "normal", "harder", "hardest"]) {
  const file = readFileSync(process.argv[2] + "/" + name + ".lua", "utf8");
  const rows = [
    ...file.matchAll(/\{ "(\w+)", "([^"]+)", "([^"]+)", (\d+) \}/g),
  ];
  const sample = rows
    .filter(([, id, , moves]) => id === "slBiS" || moves.length <= 40)
    .sort((a, b) => Number(b[1] === "slBiS") - Number(a[1] === "slBiS"))
    .slice(0, 200);
  for (const [, id, fen, line, rating] of sample) {
    const game = new Chess(fen);
    const moves = line.split(" ");
    for (const move of moves) game.move(move);
    pool.push({ id, fen, moves, rating: Number(rating) });
  }
}
if (new Set(pool.map((p) => p.id)).size !== 1000)
  throw new Error("Incomplete dataset");
writeFileSync("lib/puzzles.json", JSON.stringify(pool));
