import type { PieceSymbol, Color } from "chess.js";
const body = {
  p: "M10 40V37C10 32 18 30 19 24H16V20H18C12 12 17 6 24 6S36 12 30 20H32V24H29C30 30 38 32 38 37V40Z",
  n: "M10 39V35Q10 30 17 25L23 19L17 22L12 28L5 24L7 19L15 10L14 4L21 7L25 3L26 8C36 11 39 21 38 39Z",
  b: "M9 40V36Q10 33 19 31L18 27Q5 21 21 9A3 3 0 1 1 27 9Q43 21 30 27L29 31Q38 33 39 36V40Z",
  r: "M7 40V35L12 31L13 17L8 14V6H15V11H21V6H27V11H33V6H40V14L35 17L36 31L41 35V40Z",
  q: "M7 40V36L11 32L5 12L15 23L14 8L21 21L24 5L27 21L34 8L33 23L43 12L37 32L41 36V40Z",
  k: "M7 40V35L11 31L6 20C3 11 14 10 20 16L21 12H23V9H19V6H23V2H25V6H29V9H25V12H27L28 16C34 10 45 11 42 20L37 31L41 35V40Z",
};
const detail = {
  p: "M19 24H29",
  n: "M24 12Q34 17 33 30M12 35H36",
  b: "M19 26H29M19 30H29M26 14L20 20M12 36H36",
  r: "M13 17H35M12 31H36M9 35H39",
  q: "M12 31Q24 27 36 31M11 34Q24 30 37 34",
  k: "M12 31Q24 27 36 31M11 34Q24 30 37 34M20 17L24 25L28 17",
};
export default function Piece({
  type,
  color,
}: {
  type: PieceSymbol;
  color: Color;
}) {
  const ink = "#23232a",
    white = color === "w",
    trim = white ? ink : "#ededeb";
  return (
    <svg
      viewBox="0 0 48 46"
      aria-hidden
      className="piece"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g
        fill={white ? "#fffef8" : "#35343a"}
        stroke={white ? ink : "#1a191d"}
        strokeWidth={white ? 1.95 : 1.65}
      >
        <path d={body[type]} />
        {type === "q" &&
          [
            [5, 12],
            [14, 8],
            [24, 5],
            [34, 8],
            [43, 12],
          ].map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.25} />)}
      </g>
      <path
        d={detail[type]}
        fill="none"
        stroke={trim}
        strokeWidth={white ? 1.9 : 1.45}
      />
      {type === "n" && (
        <>
          <circle cx={18} cy={14} r={1.65} fill={trim} />
          <circle cx={10} cy={22} r={1} fill={trim} />
        </>
      )}
    </svg>
  );
}
