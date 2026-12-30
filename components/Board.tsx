import { useState, useRef } from "react";
import { Chess, type Square } from "chess.js";
import Piece from "./Piece";
type Props = {
  game: Chess;
  flip: boolean;
  disabled: boolean;
  hint: string;
  bad: string;
  coords: boolean;
  play: (move: string) => void;
};
const names = {
  p: "pawn",
  k: "king",
  q: "queen",
  b: "bishop",
  r: "rook",
  n: "knight",
};
export function Board({
  game,
  flip,
  disabled,
  hint,
  bad,
  coords,
  play,
}: Props) {
  const [selected, select] = useState<Square>();
  const [promo, promote] = useState("");
  const drag = useRef<{
    x: number;
    y: number;
    s: Square;
    el: HTMLElement;
  } | null>(null);
  const last = game.history({ verbose: true }).at(-1);
  const squares = Array.from(
    { length: 64 },
    (_, i) => ("abcdefgh"[i % 8] + (8 - Math.floor(i / 8))) as Square,
  );
  if (flip) squares.reverse();
  const targets = selected
    ? game.moves({ square: selected, verbose: true })
    : [];
  function choose(s: Square) {
    if (disabled || promo) return;
    const move = targets.find((m) => m.to === s);
    if (move) {
      const uci = move.from + move.to;
      if (move.promotion) promote(uci);
      else play(uci);
      select(undefined);
    } else
      select(
        game.get(s)?.color === game.turn() && selected !== s ? s : undefined,
      );
  }
  return (
    <div className="board" aria-label="Chessboard">
      {squares.map((s, i) => {
        const piece = game.get(s);
        const marked = last?.from === s || last?.to === s;
        const target = targets.some((m) => m.to === s);
        return (
          <button
            key={s}
            data-square={s}
            aria-label={
              s +
              (piece
                ? " " +
                  (piece.color === "w" ? "white " : "black ") +
                  names[piece.type]
                : "")
            }
            disabled={disabled}
            className={[
              "square",
              (i + Math.floor(i / 8)) % 2 ? "dark" : "light",
              marked ? "marked" : "",
              selected === s ? "selected" : "",
              hint.includes(s) ? "hint" : "",
              bad === s ? "wrong" : "",
            ].join(" ")}
            onClick={(e) => {
              if (e.detail === 0) choose(s);
            }}
            onPointerDown={(e) => {
              if (disabled || promo || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = {
                s,
                x: e.clientX,
                y: e.clientY,
                el: e.currentTarget,
              };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.s !== s || piece?.color !== game.turn()) return;
              const x = e.clientX - d.x,
                y = e.clientY - d.y;
              const svg = d.el.querySelector("svg");
              if (svg && Math.hypot(x, y) > 5) {
                select(s);
                d.el.style.zIndex = "4";
                svg.style.transform = "translate(" + x + "px," + y + "px)";
              }
            }}
            onLostPointerCapture={() => {
              if (drag.current?.s === s) {
                drag.current = null;
              }
            }}
            onPointerCancel={(e) => {
              e.currentTarget.style.zIndex = "";
              e.currentTarget.querySelector("svg")?.removeAttribute("style");
              drag.current = null;
            }}
            onPointerUp={(e) => {
              const d = drag.current;
              if (!d) return;
              drag.current = null;
              d.el.style.zIndex = "";
              d.el.querySelector("svg")?.removeAttribute("style");
              const to = document
                .elementFromPoint(e.clientX, e.clientY)
                ?.closest("button")?.dataset.square as Square | undefined;
              if (!to) return;
              if (to === s) choose(s);
              else if (piece?.color === game.turn()) {
                const m = game
                  .moves({ square: s, verbose: true })
                  .find((m) => m.to === to);
                if (m) {
                  select(undefined);
                  if (m.promotion) promote(s + to);
                  else play(s + to);
                }
              }
            }}
          >
            {coords && i % 8 === 0 && <small className="rank">{s[1]}</small>}
            {coords && i >= 56 && <small className="file">{s[0]}</small>}
            {piece && <Piece {...piece} />}
            {target && <i className={piece ? "capture" : "dot"} />}
          </button>
        );
      })}
      {promo && !disabled && (
        <div className="promotion">
          {(["q", "r", "b", "n"] as const).map((t) => (
            <button
              key={t}
              aria-label={"Promote to " + names[t]}
              onClick={() => {
                promote("");
                play(promo + t);
              }}
            >
              <Piece color={game.turn()} type={t} />
            </button>
          ))}
          <button onClick={() => promote("")}>Cancel</button>
        </div>
      )}
    </div>
  );
}
