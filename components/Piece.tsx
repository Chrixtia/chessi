import type { Color, PieceSymbol } from "chess.js";

export default function Piece({
  type,
  color,
}: {
  type: PieceSymbol;
  color: Color;
}) {
  return (
    <img
      className="piece"
      src={`/merida/${color}${type.toUpperCase()}.svg`}
      alt=""
      width={50}
      height={50}
      draggable={false}
    />
  );
}
