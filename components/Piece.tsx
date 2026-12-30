import { pieceSource } from "../lib/shop";
import type { Color, PieceSymbol } from "chess.js";

export default function Piece({
  set,
  type,
  color,
}: {
  set?: string;
  type: PieceSymbol;
  color: Color;
}) {
  return (
    <img
      className="piece"
      data-side={color}
      src={pieceSource(set, color, type)}
      alt=""
      width={50}
      height={50}
      draggable={false}
    />
  );
}
