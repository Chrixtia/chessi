import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  LockKeyhole,
  Star,
} from "lucide-react";
import { gsap } from "gsap";
const worlds = ["Clockwork Valley", "Frostpeak Pass", "Amber Hills"];
// Centers on the Blender artboard, ordered from foreground to background.
const road = [
  [196, 765],
  [250, 720],
  [196, 675],
  [142, 630],
  [196, 585],
  [250, 540],
  [304, 495],
  [358, 450],
  [304, 405],
  [250, 360],
  [196, 315],
];
const preview = [
  [358, 175],
  [304, 130],
  [250, 85],
  [196, 40],
];
export const worldSize = 20;
export function Journey({
  solved,
  large = false,
  begin,
}: {
  solved: number;
  large?: boolean;
  begin?: () => void;
}) {
  const current = Math.floor(solved / worldSize);
  const [offset, go] = useState(0);
  const world = current + offset;
  const [detail, setDetail] = useState<number | null>(null);
  const map = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const ctx = gsap.context(() => {
        gsap.from(".player", { y: -18, duration: 0.5, ease: "bounce.out" });
      }, map);
      return () => ctx.revert();
    }
  }, [world, solved]);
  const stage = world % worlds.length;
  const progress = Math.max(0, Math.min(solved - world * worldSize, worldSize));
  const base = Math.min(progress, worldSize - 6);
  return (
    <div className={"atlas stage" + stage + (large ? " large" : "")}>
      {large && (
        <div className="journeyTitle">
          <button
            aria-label="Previous world"
            disabled={world === 0}
            onClick={() => {
              go(offset - 1);
              setDetail(null);
            }}
          >
            <ChevronLeft />
          </button>
          <div>
            <small>World {world + 1}</small>
            <h2>{worlds[stage]}</h2>
          </div>
          <button
            aria-label="Next world"
            disabled={offset >= 2}
            onClick={() => {
              go(offset + 1);
              setDetail(null);
            }}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      <div className="terrain" ref={map}>
        <div className="land" />
        {preview.map(([x, y], i) => (
          <div
            key={i}
            className="step ice"
            style={{ top: y / 8 + "%", left: x / 5 + "%" }}
          >
            {i + 1}
          </div>
        ))}
        {road.map(([x, y], i) => {
          const number = base + i - 5;
          if (number < 0) return null;
          const n = number + world * worldSize;
          const active = n === solved,
            done = n < solved;
          return (
            <button
              key={n}
              aria-label={
                "Stage " +
                (n + 1) +
                (done ? " complete" : active ? " current" : " locked")
              }
              className={
                "step " +
                (active
                  ? "active"
                  : done
                    ? "done"
                    : number % 2 === 0
                      ? "bronze"
                      : "gold")
              }
              style={{ top: y / 8 + "%", left: x / 5 + "%" }}
              onClick={() =>
                active && begin ? begin() : setDetail(n === detail ? null : n)
              }
            >
              {active ? (
                <span className="player" />
              ) : done ? (
                <Check strokeWidth={4.5} size="48%" />
              ) : (
                number + 1
              )}
            </button>
          );
        })}
        {detail !== null && (
          <button className="mapNote" onClick={() => setDetail(null)}>
            {detail < solved ? (
              <>
                <Star size={16} />
                Stage {detail + 1} complete
              </>
            ) : detail === solved ? (
              "Your current puzzle"
            ) : (
              <>
                <LockKeyhole size={16} />
                Solve {detail - solved} more to unlock stage {detail + 1}
              </>
            )}
          </button>
        )}
      </div>
      {large && (
        <p className="p-3 text-center text-sm">
          {progress} / {worldSize} stages complete
        </p>
      )}
    </div>
  );
}
