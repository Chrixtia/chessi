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
  return <span className="firework" aria-hidden="true" />;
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
