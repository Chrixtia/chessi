import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/engine", { recursive: true });
for (const name of [
  "stockfish-18-lite-single.js",
  "stockfish-18-lite-single.wasm",
  "Copying.txt",
]) {
  copyFileSync(
    "node_modules/stockfish/" + (name.endsWith(".txt") ? "" : "bin/") + name,
    "public/engine/" + name,
  );
}
