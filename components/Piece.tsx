import type { PieceSymbol, Color } from "chess.js";

// Local vector interpretations of the silhouettes in the supplied board reference.
const shapes = {
  p: "M33 101 Q33 87 39 84 Q47 79 49 73 L39 63 L39 54 L48 54 C36 46 43 27 56 27 C70 27 77 45 66 54 L73 54 L73 63 L63 73 Q66 80 74 84 Q79 87 79 101 Z",
  r: "M24 101 Q24 85 29 84 L36 83 L41 47 L33 45 Q31 44 29 25 Q28 22 40 22 L42 32 L49 32 L49 21 Q56 19 63 21 L63 32 L71 32 L72 22 Q84 21 83 25 L80 44 L71 47 L76 83 Q87 83 88 90 L88 101 Z",
  n: "M17 101 Q17 90 20 87 Q22 84 33 84 L50 59 L46 53 L34 65 L19 61 L28 40 L42 25 L42 13 Q51 11 57 21 C84 24 91 53 89 85 Q96 85 96 101 Z",
  b: "M20 101 Q21 86 28 85 L39 83 C24 72 27 55 37 39 L51 17 Q56 9 61 17 L76 40 C85 57 88 71 73 83 Q90 84 91 89 L92 101 Z",
  q: "M23 101 L23 84 Q17 68 13 38 C4 37 4 25 12 24 C20 23 22 32 17 36 L32 50 L34 27 C25 26 25 14 34 14 C43 14 43 24 38 26 L48 41 L54 21 C46 19 47 7 56 7 C65 7 66 19 58 21 L64 41 L74 26 C68 23 70 13 78 14 C87 14 87 26 78 27 L80 50 L95 36 C90 32 92 23 100 24 C109 25 108 37 99 38 Q96 67 89 84 L89 101 Z",
  k: "M22 101 Q21 89 22 84 L7 61 C-1 38 25 22 44 36 L49 40 L49 29 L41 29 L41 19 L49 19 L49 9 L63 9 L63 19 L72 19 L72 29 L63 29 L63 40 C84 17 115 37 105 62 L90 84 L90 101 Z M40 68 L28 68 Q19 55 24 50 Q30 44 40 54 Z M72 68 L72 54 Q82 44 88 50 Q93 55 84 68 Z",
};
const lines = {
  p: "M39 63 L52 54 L39 54 Z",
  r: "M34 45 Q56 43 78 45 L71 48 Q56 45 41 48 Z M34 83 Q55 80 77 83 L77 85 Q56 83 34 85Z",
  b: "M39 83 Q56 80 73 83 L73 85 Q56 84 39 85 Z M56 59 L56 46 L69 30 L72 35 Z",
  n: "M44 51 Q47 46 50 48 L47 54Z M31 84 Q54 81 89 84 L90 86 Q55 84 30 86Z",
  q: "M23 84 Q56 80 89 84 L89 86 Q56 83 23 86Z",
  k: "M22 84 Q56 80 90 84 L90 86 Q56 83 22 86Z",
};
export default function Piece({
  type,
  color,
}: {
  type: PieceSymbol;
  color: Color;
}) {
  const white = color === "w";
  const ink = white ? "#474442" : "#292724";
  return (
    <svg
      viewBox="0 0 112 112"
      aria-hidden
      className="piece"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path
        fill={white ? "#fffefa" : "#595653"}
        fillRule="evenodd"
        stroke={ink}
        strokeWidth={2.7}
        d={shapes[type]}
      />
      <path fill={ink} d={lines[type]} />
      {type === "n" && (
        <ellipse
          cx="51"
          cy="34"
          rx="3.5"
          ry="4.5"
          fill={ink}
          transform="rotate(25 51 34)"
        />
      )}
      {type === "p" && <path fill={ink} d="M47 54 L53 50 L53 55 L47 55Z" />}
    </svg>
  );
}
