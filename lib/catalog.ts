import starter from "./puzzles.json";

const originals = new Map(starter.map((p) => [p.id, p]));
// Keep the move strings packed until a puzzle is actually played.
const rows = new Map<string, string>();
const ratings: string[][] = [];
let loaded = false;
let pending: Promise<void> | undefined;

export function hasPuzzle(id: string) {
  return originals.has(id) || (loaded && rows.has(id));
}
export function lookup(id: string) {
  const original = originals.get(id);
  if (original) return original;
  const row = loaded && rows.get(id);
  if (!row) return;
  const [rating, , fen, line] = row.split(",");
  return { id, rating: Number(rating), fen, moves: line.split(" ") };
}

export async function indexPack(response: Response) {
  if (!response.ok || !response.body) throw Error("Puzzle download failed");
  const stream = response.body
    .pipeThrough(new DecompressionStream("gzip"))
    .pipeThrough(new TextDecoderStream());
  const reader = stream.getReader();
  let tail = "";
  let last = performance.now();
  while (true) {
    const { done, value } = await reader.read();
    const batch = (tail + (value ?? "\n")).split("\n");
    tail = batch.pop()!;
    for (const row of batch) {
      const comma = row.indexOf(",");
      const rating = Number(row.slice(0, comma));
      const id = row.slice(comma + 1, comma + 6);
      rows.set(id, row);
      (ratings[rating] ??= []).push(id);
    }
    if (done) break;
    if (performance.now() - last > 5) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      last = performance.now();
    }
  }
  if (rows.size !== 100000) throw Error("Incomplete puzzle pack");
  for (const p of starter) (ratings[p.rating] ??= []).push(p.id);
  loaded = true;
}

export function loadPack() {
  return (pending ??= fetch("/tactics.gz", {
    signal: AbortSignal.timeout(30000),
  }).then(indexPack));
}

export function packSize() {
  return starter.length + (loaded ? rows.size : 0);
}

export function nearest(target: number, seen: Set<string>) {
  if (!loaded) return;
  const center = Math.max(0, Math.min(ratings.length - 1, Math.round(target)));
  for (let d = 0; d < ratings.length; d++) {
    for (const rating of [center - d, center + d]) {
      const id = ratings[rating]?.find((id) => !seen.has(id));
      if (id) return lookup(id);
    }
  }
}
