import { useState, useRef } from "react";
import { Chess, type Square } from "chess.js";
import { Dialog } from "./Dialog";
import { ArrowDown, Crown } from "lucide-react";
import Piece from "./Piece";
type Props = {
  game: Chess;
  blank: boolean;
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
  blank,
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
    image: HTMLImageElement | null;
  } | null>(null);
  function clearDrag() {
    const d = drag.current;
    if (!d) return;
    d.el.style.zIndex = "";
    if (d.image) d.image.style.transform = "";
    drag.current = null;
  }
  const last = blank ? undefined : game.history({ verbose: true }).at(-1);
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
        const piece = blank ? undefined : game.get(s);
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
                image: e.currentTarget.querySelector("img"),
              };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.s !== s || piece?.color !== game.turn()) return;
              const x = e.clientX - d.x,
                y = e.clientY - d.y;
              const image = d.image;
              if (image && Math.hypot(x, y) > 5) {
                select(s);
                d.el.style.zIndex = "4";
                image.style.transform = "translate(" + x + "px," + y + "px)";
              }
            }}
            onLostPointerCapture={() => {
              if (drag.current?.s === s) clearDrag();
            }}
            onPointerCancel={clearDrag}
            onPointerUp={(e) => {
              if (drag.current?.s !== s) return;
              clearDrag();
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
            {hint === s && (
              <ArrowDown className={"pointer " + (i < 8 ? "below" : "")} />
            )}
            {target && <i className={piece ? "capture" : "dot"} />}
          </button>
        );
      })}
      {bad && last && (
        <MoveArrow
          from={squares.indexOf(last.from)}
          to={squares.indexOf(last.to)}
        />
      )}
      {promo && !disabled && (
        <Dialog label="Pawn promotion" close={() => promote("")}>
          <h2>
            <Crown />
            Promote pawn
          </h2>
          <p>Choose a piece for {promo.slice(2)}.</p>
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
                {names[t]}
              </button>
            ))}
          </div>
          <button className="cancel" onClick={() => promote("")}>
            Cancel
          </button>
        </Dialog>
      )}
    </div>
  );
}

function MoveArrow({ from, to }: { from: number; to: number }) {
  const x = (from % 8) + 0.5,
    y = Math.floor(from / 8) + 0.5;
  const dx = (to % 8) - (from % 8),
    dy = Math.floor(to / 8) - Math.floor(from / 8);
  const length = Math.hypot(dx, dy) - 0.27;
  return (
    <svg aria-hidden className="moveArrow" viewBox="0 0 8 8">
      <g
        transform={`translate(${x} ${y}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`}
      >
        <path
          d={`M0 0 H${length - 0.16}`}
          stroke="currentColor"
          strokeWidth=".11"
          strokeLinecap="round"
        />
        <path d={`M${length} 0 l-.32 -.19 v.38 Z`} fill="currentColor" />
      </g>
    </svg>
  );
}
