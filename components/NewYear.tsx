import { memo, useEffect, useState } from "react";
import { celebrationYear } from "../lib/season";
import { sound } from "../lib/sound";

export function useNewYear() {
  const [year, setYear] = useState<number | null>(null);
  useEffect(() => {
    let id: number;
    function update() {
      clearTimeout(id);
      const now = new Date();
      setYear(celebrationYear(now));
      const tomorrow = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
      );
      id = window.setTimeout(update, tomorrow.getTime() - now.getTime());
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(id);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return year;
}

export function Firework() {
  return (
    <svg viewBox="-60 -60 120 120" fill="currentColor">
      {Array.from({ length: 16 }, (_, i) => (
        <g key={i} transform={`rotate(${22.5 * i})`}>
          <path
            d={
              i % 2
                ? "M0 -6Q-4 -22 0 -36Q3 -29 0 -6"
                : "M0 -13Q-3 -42 0 -48Q4 -41 0 -13"
            }
          />
          <circle cy={i % 2 ? -43 : -54} r={i % 2 ? 1.6 : 2.2} />
          {i % 4 === 1 && (
            <path
              transform="translate(0 -52)"
              d="M0 -6Q0 0 5 0Q0 0 0 6Q0 0 -5 0Q0 0 0 -6"
            />
          )}
        </g>
      ))}
    </svg>
  );
}
export const Fireworks = memo(function Fireworks({ map }: { map: boolean }) {
  return (
    <div
      className={map ? "fireworks skyShow" : "fireworks"}
      aria-hidden
      onAnimationStart={(e) => {
        if (map && e.target === e.currentTarget.firstElementChild)
          sound("sparkle");
      }}
    >
      <Firework />
      <Firework />
      <Firework />
      <Firework />
    </div>
  );
});

export function NewYearBadge({ year }: { year: number }) {
  return (
    <span className="yearBadge" aria-label={"Happy New Year " + year}>
      <Firework />
      <span>Happy New Year</span> {year}
    </span>
  );
}
