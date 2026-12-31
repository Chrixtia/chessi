import starter from "./puzzles.json";
import ranges from "./ranges.json";

type Puzzle = (typeof starter)[number];
const originals = new Map(starter.map((p) => [p.id, p]));
const batchSize = 10_000;
const expanded = ranges.length * batchSize;
type Batch = { rows: Map<string, string>; byRating: Map<number, string[]> };
const batches = new Map<number, Batch>();
const pending = new Map<number, Promise<Batch>>();
let directory = "";
let loading: Promise<void> | undefined;

async function unpack(response: Response) {
  if (!response.ok || !response.body) throw Error("Puzzle download failed");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

function download(url: string) {
  return fetch(url, { signal: AbortSignal.timeout(30000) });
}

export async function indexPack(response: Response) {
  const data = await unpack(response);
  if (data.length !== expanded * 6) throw Error("Incomplete puzzle directory");
  directory = data;
}

export function loadPack() {
  return (loading ??= download("/tactics/index.gz")
    .then(indexPack)
    .catch((error) => {
      loading = undefined;
      throw error;
    }));
}

// Each record is a five-character Lichess ID and one ASCII batch number.
// Binary search keeps a million entries in one string, without a JS map.
export function batchFor(id: string) {
  if (typeof id !== "string" || id.length !== 5) return -1;
  let low = 0,
    high = directory.length / 6;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const key = directory.slice(mid * 6, mid * 6 + 5);
    if (key === id) return directory.charCodeAt(mid * 6 + 5);
    if (key < id) low = mid + 1;
    else high = mid;
  }
  return -1;
}

export function hasPuzzle(id: string) {
  return originals.has(id) || batchFor(id) >= 0;
}

function parse(row: string): Puzzle {
  const [rating, id, fen, line] = row.split(",");
  return { id, rating: Number(rating), fen, moves: line.split(" ") };
}

export function lookup(id: string) {
  const row = batches.get(batchFor(id))?.rows.get(id);
  return row ? parse(row) : originals.get(id);
}

async function loadBatch(n: number) {
  const cached = batches.get(n);
  if (cached) return cached;
  const flight = pending.get(n);
  if (flight) return flight;
  const task = download("/tactics/" + n + ".gz")
    .then(unpack)
    .then((text) => {
      const rows = new Map<string, string>();
      const byRating = new Map<number, string[]>();
      for (const row of text.split("\n")) {
        const i = row.indexOf(",") + 1;
        const id = row.slice(i, i + 5);
        const rating = parseInt(row, 10);
        rows.set(id, row);
        const group = byRating.get(rating);
        if (group) group.push(id);
        else byRating.set(rating, [id]);
      }
      if (rows.size !== batchSize) throw Error("Incomplete puzzle batch");
      // A move across a rating boundary should not evict the previous puzzle.
      if (batches.size >= 3) batches.delete(batches.keys().next().value!);
      const batch = { rows, byRating };
      batches.set(n, batch);
      return batch;
    })
    .finally(() => pending.delete(n));
  pending.set(n, task);
  return task;
}

export async function restorePuzzle(id: string) {
  const n = batchFor(id);
  if (n >= 0 && !(await loadBatch(n)).rows.has(id))
    throw Error("Missing saved puzzle");
}

export function packSize() {
  return originals.size + (directory ? expanded : 0);
}

export async function closest(
  target: number,
  seen: Set<string>,
  best?: Puzzle,
) {
  // Consecutive batches are sorted by Elo. Only cross a boundary if
  // the next range can still beat the closest unseen puzzle.
  const order = ranges
    .map(([low, high], n) => ({
      n,
      gap: Math.max(0, low - target, target - high),
    }))
    .sort((a, b) => a.gap - b.gap);
  let distance = best ? Math.abs(target - best.rating) : Infinity;
  for (const { n, gap } of order) {
    if (gap > distance) break;
    const batch = await loadBatch(n);
    for (const [rating, ids] of batch.byRating) {
      if (rating > target + distance) break;
      const d = Math.abs(target - rating);
      if (d > distance) continue;
      const id = ids.find((id) => !seen.has(id));
      if (!id) continue;
      best = parse(batch.rows.get(id)!);
      distance = d;
      if (!distance) return best;
      if (rating >= target) break;
    }
  }
  return best;
}
