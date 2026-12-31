import { useRef, useState, type PointerEvent } from "react";
import type { Square } from "chess.js";
import { sound } from "../lib/sound";

type Mark = { from: Square; to: Square; color: string };
const orange = "#ff9416";
export function useAnnotations() {
  const [marks, setMarks] = useState<Mark[]>([]);
  const [preview, setPreview] = useState<Mark>();
  const drawing = useRef<Mark | undefined>(undefined);
  function cancel() {
    drawing.current = undefined;
    setPreview(undefined);
  }
  function clear() {
    cancel();
    if (marks.length) setMarks([]);
  }
  function target(e: PointerEvent) {
    const square = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>("[data-square]");
    if (square && e.currentTarget.contains(square))
      return square.dataset.square as Square;
  }
  return {
    clear,
    marks: preview ? [...marks, preview] : marks,
    events: {
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      onPointerDownCapture: (e: PointerEvent) => {
        if (e.button === 0) return clear();
        if (e.button !== 2) return;
        const from = target(e);
        if (!from) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drawing.current = {
          from,
          to: from,
          color: e.shiftKey
            ? "#59c343"
            : e.ctrlKey
              ? "#f13f35"
              : e.altKey
                ? "#3388fa"
                : orange,
        };
        sound("select");
      },
      onPointerMoveCapture: (e: PointerEvent) => {
        if (!drawing.current) return;
        const to = target(e);
        if (!to) return setPreview(undefined);
        if (!preview || drawing.current.to !== to) {
          drawing.current = { ...drawing.current, to };
          setPreview(drawing.current);
        }
      },
      onPointerUpCapture: (e: PointerEvent) => {
        const start = drawing.current;
        if (!start) return;
        const to = target(e);
        cancel();
        if (!to) return;
        const same = (m: Mark) => m.from === start.from && m.to === to;
        const rest = marks.filter((m) => !same(m));
        if (rest.length === marks.length) rest.push({ ...start, to });
        sound(rest.length > marks.length ? "draw" : "close");
        setMarks(rest);
      },
      onLostPointerCapture: cancel,
      onPointerCancel: cancel,
    },
  };
}

export function Arrows({
  squares,
  marks,
  hint,
  error,
}: {
  squares: Square[];
  marks: Mark[];
  hint: string;
  error?: { from: Square; to: Square };
}) {
  const arrows = [...marks];
  if (error) arrows.push({ ...error, color: "#e43620" });
  else if (hint.length === 4)
    arrows.push({
      from: hint.slice(0, 2) as Square,
      to: hint.slice(2) as Square,
      color: orange,
    });
  if (!arrows.length) return null;
  return (
    <svg aria-hidden className="moveArrow" viewBox="0 0 8 8">
      {arrows.map(({ from, to, color }, i) => {
        const a = squares.indexOf(from),
          b = squares.indexOf(to);
        const x = (a % 8) + 0.5,
          y = Math.floor(a / 8) + 0.5;
        const u = (b % 8) + 0.5,
          v = Math.floor(b / 8) + 0.5;
        if (a === b)
          return (
            <rect
              key={i}
              x={x - 0.5}
              y={y - 0.5}
              width="1"
              height="1"
              fill={color}
              opacity=".58"
            />
          );
        // Knights take the long leg first. The head points down the final leg.
        const knight = Math.abs((x - u) * (y - v)) === 2;
        const cx = knight && Math.abs(x - u) === 2 ? u : x;
        const cy = knight && Math.abs(y - v) === 2 ? v : y;
        const angle = Math.atan2(v - cy, u - cx);
        return (
          <g key={i} fill={color} opacity=".83">
            <path
              d={`M${x} ${y} L${cx} ${cy} L${u - 0.36 * Math.cos(angle)} ${v - 0.36 * Math.sin(angle)}`}
              stroke={color}
              strokeWidth=".16"
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
            <path
              transform={`translate(${u} ${v}) rotate(${(angle * 180) / Math.PI})`}
              d="M.08 0L-.43 -.32V.32Z"
            />
          </g>
        );
      })}
    </svg>
  );
}
