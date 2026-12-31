// The static export is the inventory, including lazy Stockfish and shop assets.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";

const worker = await readFile("scripts/service-worker.js", "utf8");
const hash = createHash("sha256").update(worker);
const files = (await readdir("out", { recursive: true }))
  .filter(
    (file) =>
      file === "index.html" ||
      /(^|\/)(copying|notice|fonts-license)\.txt$/i.test(file) ||
      (file !== "sw.js" &&
        /\.(js|css|gz|wasm|woff2|svg|png|webp|glb|webmanifest)$/.test(file)),
  )
  .sort();
if (
  !files.includes("index.html") ||
  !files.includes("tactics/index.gz") ||
  !Array.from({ length: 100 }, (_, i) => "tactics/" + i + ".gz").every((file) =>
    files.includes(file),
  ) ||
  !files.some((file) => file.endsWith(".wasm"))
)
  throw new Error(
    "Offline play requires the exported app, all puzzle files and Stockfish",
  );
for (const file of files)
  hash.update(file).update(await readFile("out/" + file));
const paths = files.map((file) => (file === "index.html" ? "/" : "/" + file));
await writeFile(
  "out/sw.js",
  `const version = "${hash.digest("hex").slice(0, 16)}";
const assets = ${JSON.stringify(paths)};
${worker}`,
);
console.log(`Offline bundle includes ${paths.length} files`);
