import { Gem, TrendingDown, TrendingUp, Zap } from "lucide-react";
import { placementSize, type Result } from "../lib/game";

export function EloChange({ delta }: { delta: number }) {
  const direction = delta > 0 ? "gain" : delta < 0 ? "loss" : "same";
  const Trend = delta > 0 ? TrendingUp : TrendingDown;
  return (
    <span className="eloChange" data-direction={direction}>
      {delta !== 0 && <Trend size={16} aria-hidden="true" />}
      {delta === 0
        ? "Elo unchanged"
        : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} Elo`}
    </span>
  );
}

export function Rewards({ points, xp }: Pick<Result, "points" | "xp">) {
  if (!points && !xp) return <span className="noRewards">No rewards</span>;
  return (
    <span className="rewards">
      <span>
        <Gem size={15} aria-hidden="true" />+{points} points
      </span>
      <span>
        <Zap size={15} aria-hidden="true" />+{xp} XP
      </span>
    </span>
  );
}

export function RatingProgress({
  played,
  rating,
  delta,
}: {
  played: number;
  rating: number;
  delta: number;
}) {
  const current = rating.toLocaleString("en-US");
  if (played < placementSize)
    return (
      <>
        Placement {played} of {placementSize}
        <span className="placementSteps" aria-hidden="true">
          {Array.from({ length: placementSize }, (_, step) => (
            <i key={step} data-complete={step < played} />
          ))}
        </span>
      </>
    );
  if (played === placementSize) return <>Estimated puzzle Elo · {current}</>;
  return (
    <span>
      Puzzle Elo ·{" "}
      {delta !== 0 && (
        <>
          {(rating - delta).toLocaleString("en-US")}{" "}
          <span aria-hidden="true">→</span>
          <span className="sr-only">to</span>{" "}
        </>
      )}
      {current}
    </span>
  );
}
