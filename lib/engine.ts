import { Chess } from "chess.js";

type Score = { value: number; label: string; reply: string };
function search(engine: Worker, fen: string): Promise<Score> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("Engine timeout")),
      12000,
    );
    let value = 0,
      label = "";
    engine.onerror = () => {
      clearTimeout(timeout);
      reject(new Error("Engine unavailable"));
    };
    engine.onmessage = ({ data }: MessageEvent<string>) => {
      const score = data.match(/score (cp|mate) (-?\d+)/);
      if (score) {
        // Stockfish evaluates for the side to move, here the opponent.
        const n = -Number(score[2]);
        value = score[1] === "mate" ? Math.sign(n) * 10000 : n;
        label =
          score[1] === "mate"
            ? n > 0
              ? "forced mate"
              : "mate against you"
            : (n > 0 ? "+" : "") + (n / 100).toFixed(1);
      }
      if (data.startsWith("bestmove")) {
        clearTimeout(timeout);
        if (!label) return reject(new Error("No evaluation"));
        resolve({ value, label, reply: data.split(" ")[1] });
      }
    };
    engine.postMessage("position fen " + fen);
    engine.postMessage("go depth 12");
  });
}
async function evaluate(
  engine: Worker,
  fen: string,
  move: string,
): Promise<Score> {
  const g = new Chess(fen);
  g.move(move);
  if (g.isCheckmate()) return { value: 10000, label: "checkmate", reply: "" };
  if (g.isDraw()) return { value: 0, label: "draw", reply: "" };
  return search(engine, g.fen());
}
export async function judge(fen: string, played: string, expected: string) {
  const engine = new Worker("/engine/stockfish-18-lite-single.js");
  try {
    const actual = await evaluate(engine, fen, played);
    const best = await evaluate(engine, fen, expected);
    const g = new Chess(fen);
    const move = g.move(played);
    const response = actual.reply ? g.move(actual.reply) : null;
    const pieces = {
      p: "pawn",
      r: "rook",
      q: "queen",
      b: "bishop",
      k: "king",
      n: "knight",
    };
    const consequence = response?.captured
      ? " taking your " + pieces[response.captured]
      : response?.san.endsWith("+")
        ? " with check"
        : "";
    const detail = response
      ? `allows ${response.san}${consequence}`
      : "draws the game";
    const loss = best.value - actual.value;
    const reason =
      best.value === 10000 && actual.value < 10000
        ? "You missed a forced mate."
        : loss <= 50
          ? "Close evaluation. Find the puzzle line."
          : "The puzzle line scores " + best.label + ".";
    return {
      evaluation:
        move.san + " (" + actual.label + ") · Puzzle line (" + best.label + ")",
      text: `${move.san} ${detail} (${actual.label}). ${reason}`,
      credit: loss <= 50 ? 0.4 : loss <= 150 ? 0.2 : 0,
    };
  } finally {
    engine.terminate();
  }
}
