import { BoardModel } from "./BoardModel";
import { boardSource, isSet, pieceSets, pieceSource } from "../lib/shop";
import { useState, useRef, useLayoutEffect } from "react";
import { Chess, type Square } from "chess.js";
import { sound } from "../lib/sound";
import { Dialog } from "./Dialog";
import { Arrows, useAnnotations } from "./Arrows";
import { Crown } from "lucide-react";
import Piece from "./Piece";
type Props = {
  set?: string;
  launching: boolean;
  resuming: boolean;
  game: Chess;
  finishing: boolean;
  landed: () => void;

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
// Match the same square first, then the nearest unused piece of the same
// color and type. Missing material leaves the board and promotions enter
// from the back rank. Coordinates are screen-relative for black and flips.
function arrange(
  root: HTMLElement,
  from: Chess | undefined,
  to: Chess,
  oldFlip: boolean,
  flip: boolean,
  done: () => void,
  set?: string,
) {
  const remaining =
    from
      ?.board()
      .flat()
      .filter((p) => p !== null) ?? [];
  const targets = to
    .board()
    .flat()
    .filter((p) => p !== null);
  const point = (sq: string, reversed: boolean) => {
    const x = sq.charCodeAt(0) - 97,
      y = 8 - Number(sq[1]);
    return reversed ? [7 - x, 7 - y] : [x, y];
  };
  const motions: Animation[] = [];
  const outgoing: HTMLElement[] = [];
  // Reserve stationary pieces before assigning the others.
  targets.sort((a, b) => Number(same(b)) - Number(same(a)));
  function same(p: (typeof targets)[number]) {
    const old = from?.get(p.square);
    return old?.type === p.type && old.color === p.color;
  }
  for (const piece of targets) {
    const [x, y] = point(piece.square, flip);
    let best = -1,
      distance = Infinity;
    remaining.forEach((old, i) => {
      if (old.type !== piece.type || old.color !== piece.color) return;
      const [a, b] = point(old.square, flip);
      const d = Math.hypot(a - x, b - y);
      if (d < distance) {
        distance = d;
        best = i;
      }
    });
    const [a, b] =
      best >= 0
        ? point(remaining.splice(best, 1)[0].square, oldFlip)
        : [x, y < 4 ? -1 : 8];
    if (a === x && b === y) continue;
    const img = root.querySelector<HTMLImageElement>(
      `[data-square="${piece.square}"] img`,
    )!;
    motions.push(
      img.animate(
        [
          {
            transform: `translate(${100 * (a - x)}%,${100 * (b - y)}%) scale(.96)`,
            opacity: best >= 0 ? 1 : 0,
          },
          { transform: "translate(0,0) scale(1.05)", opacity: 1, offset: 0.82 },
          { transform: "none", opacity: 1 },
        ],
        {
          duration: from ? 530 : 380,
          delay: Math.abs(x - 3.5) * 24,
          fill: "backwards",
          easing: "cubic-bezier(.25,.7,.3,1)",
        },
      ),
    );
  }
  for (const piece of remaining) {
    const [x, y] = point(piece.square, oldFlip);
    const ghost = new Image();
    ghost.alt = "";
    ghost.src = pieceSource(set, piece.color, piece.type);
    ghost.className = "departing";
    ghost.style.left = x * 12.5 + "%";
    ghost.style.top = y * 12.5 + "%";
    root.appendChild(ghost);
    outgoing.push(ghost);
    motions.push(
      ghost.animate(
        [
          { transform: "none", opacity: 1 },
          {
            transform: `translateY(${y < 4 ? -120 : 120}%) scale(.55)`,
            opacity: 0,
          },
        ],
        { duration: 300, fill: "forwards" },
      ),
    );
  }
  let active = true;
  Promise.allSettled(motions.map((m) => m.finished)).then(() => {
    outgoing.forEach((el) => el.remove());
    if (active) done();
  });
  return () => {
    active = false;
    motions.forEach((m) => m.cancel());
    outgoing.forEach((el) => el.remove());
  };
}

export function Board({ theme, ...props }: Props & { theme: string }) {
  const model = isSet(props.set) ? props.set : undefined;
  return (
    <div className="board" data-set={model}>
      <img
        className="boardSurface"
        alt=""
        src={
          model ? "/sets/" + pieceSets[model].dir + ".webp" : boardSource(theme)
        }
        draggable={false}
      />
      {model && (
        <>
          <BoardModel key={model} name={model} />
          <div className="tileTint" aria-hidden="true" />
        </>
      )}
      <Playfield {...props} />
    </div>
  );
}

function Playfield({
  set,
  launching,
  resuming,
  game,
  finishing,
  landed,

  flip,
  disabled,
  hint,
  bad,
  coords,
  play,
}: Props) {
  const annotations = useAnnotations();
  const [cursor, setCursor] = useState<Square>();
  // Native disabled buttons lose keyboard focus during automatic replies.
  const keyboardMove = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    if (disabled) return;
    if (document.activeElement === document.body) keyboardMove.current?.focus();
    keyboardMove.current = null;
  }, [disabled]);
  const [selected, select] = useState<Square>();
  const [promo, promote] = useState("");
  const drag = useRef<{
    x: number;
    y: number;
    s: Square;
    dragging?: boolean;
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
  const history = game.history({ verbose: true });
  const last = history.at(-1);
  const board = useRef<HTMLDivElement>(null);
  const previous = useRef<{ game: Chess; flip: boolean } | null>(null);
  useLayoutEffect(
    () => () => {
      previous.current = null;
    },
    [],
  );
  const drop = useRef<{ x: number; y: number } | null>(null);

  // After setup, a position change is one move or the inverse of a miss.
  // Animating the destination image keeps the accessible board up to date.
  useLayoutEffect(() => {
    if (previous.current?.game !== game) annotations.clear();
    // Passing can start a new position while a piece is selected.
    if (!history.length) select(undefined);
    const before = previous.current;
    previous.current = { game, flip };

    // The splash owns the first entrance. Do not start a second deal if
    // hydration finishes just as the splash fades.
    if (!before && launching) return;
    const root = board.current!;
    const dropped = drop.current;
    drop.current = null;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      queueMicrotask(landed);
      return;
    }
    if (!before || resuming || !history.length || before.flip !== flip) {
      if (before && !history.length && before.game !== game) sound("deal");
      return arrange(
        root,
        before?.game,
        game,
        before?.flip ?? flip,
        flip,
        landed,
        set,
      );
    }
    const oldMoves = before.game.history({ verbose: true });
    const undo = oldMoves.length > history.length;
    const move = (undo ? oldMoves.at(-1) : last)!;
    const animations: Animation[] = [];
    function slide(from: string, to: string, dragOffset = { x: 0, y: 0 }) {
      if (undo) [from, to] = [to, from];
      const start = root
        .querySelector<HTMLElement>(`[data-square="${from}"]`)!
        .getBoundingClientRect();
      const end = root.querySelector<HTMLElement>(`[data-square="${to}"]`)!;
      const rect = end.getBoundingClientRect();
      const x = start.x - rect.x + dragOffset.x;
      const y = start.y - rect.y + dragOffset.y;
      animations.push(end.animate({ zIndex: ["4", "4"] }, 260));
      animations.push(
        end
          .querySelector("img")!
          .animate(
            [
              { transform: `translate(${x}px, ${y}px) scale(1.06)` },
              { transform: "scale(.93)", offset: 0.82 },
              { transform: "none" },
            ],
            { duration: 260, easing: "cubic-bezier(.22,.65,.34,1)" },
          ),
      );
    }
    slide(move.from, move.to, dropped ?? undefined);
    if (move.isKingsideCastle() || move.isQueensideCastle()) {
      const rank = move.from[1];
      slide(
        (move.isKingsideCastle() ? "h" : "a") + rank,
        (move.isKingsideCastle() ? "f" : "d") + rank,
      );
    }
    animations[0].onfinish = () =>
      sound(finishing && game.isCheckmate() ? "tip" : "land");
    if (finishing) {
      const mate = game.isCheckmate();
      const target = mate
        ? game.findPiece({ type: "k", color: game.turn() })[0]
        : move.to;
      const square = root.querySelector<HTMLElement>(
        `[data-square="${target}"]`,
      )!;
      const duration = mate ? 880 : 440;
      animations.push(
        square.animate(
          [
            { boxShadow: "inset 0 0 0 transparent" },
            {
              boxShadow: `inset 0 0 3cqw ${mate ? "#e04428" : "#ffac24"}`,
              offset: 0.45,
            },
            { boxShadow: "inset 0 0 1.6cqw #ffac24" },
          ],
          { delay: 260, duration, fill: "forwards" },
        ),
      );
      if (mate)
        animations.push(
          square
            .querySelector("img")!
            .animate(
              [
                { transform: "none" },
                { transform: "rotate(-12deg)", offset: 0.17 },
                { transform: "translateY(12%) rotate(94deg)", offset: 0.54 },
                { transform: "translateY(7%) rotate(82deg)", offset: 0.65 },
                { transform: "translateY(10%) rotate(90deg)", offset: 0.78 },
                { transform: "translateY(10%) rotate(90deg)" },
              ],
              { delay: 260, duration, fill: "forwards", easing: "ease-in-out" },
            ),
        );
    }
    let active = true;
    Promise.allSettled(animations.map((a) => a.finished)).then(() => {
      if (active) landed();
    });
    return () => {
      active = false;
      animations.forEach((a) => a.cancel());
    };
  }, [game, flip]);
  const squares = Array.from(
    { length: 64 },
    (_, i) => ("abcdefgh"[i % 8] + (8 - Math.floor(i / 8))) as Square,
  );
  if (flip) squares.reverse();
  const targets = selected
    ? game.moves({ square: selected, verbose: true })
    : [];
  // Use the displayed order so the arrow keys also work on a flipped board.
  function navigate(event: React.KeyboardEvent, index: number) {
    let next = index;
    switch (event.key) {
      case "ArrowRight":
        if (index % 8 < 7) next++;
        break;
      case "ArrowLeft":
        if (index % 8 > 0) next--;
        break;
      case "ArrowUp":
        next -= 8;
        break;
      case "ArrowDown":
        next += 8;
        break;
      case "Escape":
        select(undefined);
        annotations.clear();
        break;
      default:
        return;
    }
    event.preventDefault();
    if (squares[next] && next !== index)
      board.current
        ?.querySelector<HTMLButtonElement>(`[data-square="${squares[next]}"]`)
        ?.focus();
  }
  function askPromotion(uci: string) {
    sound("promote");
    promote(uci);
  }
  function choose(s: Square) {
    if (disabled || promo) return;
    const move = targets.find((m) => m.to === s);
    if (move) {
      const uci = move.from + move.to;
      if (move.promotion) askPromotion(uci);
      else play(uci);
      select(undefined);
    } else {
      const next =
        game.get(s)?.color === game.turn() && selected !== s ? s : undefined;
      sound(next ? "select" : "tap");
      select(next);
    }
  }
  return (
    <div
      {...annotations.events}
      ref={board}
      className="playfield"
      role="group"
      aria-label="Chessboard"
      aria-description="Use arrow keys to move, Enter or Space to select, and Escape to cancel."
    >
      {squares.map((s, i) => {
        const piece = game.get(s);
        const marked = last?.from === s || last?.to === s;
        const target = targets.some((m) => m.to === s);
        return (
          <button
            key={s}
            data-square={s}
            data-rank={coords && i % 8 === 0 ? s[1] : undefined}
            data-file={coords && i >= 56 ? s[0] : undefined}
            style={{ "--file": i % 8 } as React.CSSProperties}
            aria-label={
              s +
              (piece
                ? " " +
                  (piece.color === "w" ? "white " : "black ") +
                  names[piece.type]
                : "")
            }
            disabled={disabled}
            aria-pressed={s === selected}
            tabIndex={s === (cursor ?? squares[0]) ? 0 : -1}
            onFocus={() => setCursor(s)}
            onKeyDown={(event) => navigate(event, i)}
            className={[
              "square",
              (i + Math.floor(i / 8)) % 2 ? "dark" : "light",
              marked ? "marked" : "",
              selected === s ? "selected" : "",
              hint.includes(s) ? "hint" : "",
              bad === s ? "wrong" : "",
            ].join(" ")}
            onClick={(e) => {
              if (e.detail === 0) {
                if (target) keyboardMove.current = e.currentTarget;
                choose(s);
              }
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
                if (!d.dragging) {
                  sound("select");
                  d.dragging = true;
                  select(s);
                }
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
              const { x, y } = drag.current;
              clearDrag();
              const to = document
                .elementFromPoint(e.clientX, e.clientY)
                ?.closest("button")?.dataset.square as Square | undefined;
              if (!to) return sound("close");
              if (to === s) choose(s);
              else if (piece?.color === game.turn()) {
                const m = game
                  .moves({ square: s, verbose: true })
                  .find((m) => m.to === to);
                if (m) {
                  select(undefined);
                  if (m.promotion) askPromotion(s + to);
                  else {
                    drop.current = { x: e.clientX - x, y: e.clientY - y };
                    play(s + to);
                  }
                } else sound("close");
              }
            }}
          >
            {piece && <Piece set={set} {...piece} />}
            {target && <i className={piece ? "capture" : "dot"} />}
          </button>
        );
      })}
      <Arrows
        squares={squares}
        marks={annotations.marks}
        hint={hint}
        error={bad ? last : undefined}
      />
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
                <Piece set={set} color={game.turn()} type={t} />
                {names[t]}
              </button>
            ))}
          </div>
          <button
            data-sound="close"
            className="cancel"
            onClick={() => promote("")}
          >
            Cancel
          </button>
        </Dialog>
      )}
    </div>
  );
}
