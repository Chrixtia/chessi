import { useEffect, useState } from "react";
import { newYearDays } from "../lib/season";
import { Firework } from "./NewYear";
import "./loading.css";

// Static exports have no request-time local clock. Choose the first paint
// before the app bundle arrives. useNewYear takes over after hydration.
const firstPaint = `{
  const today = new Date();
  if (today.getMonth() === 0 && today.getDate() <= ${newYearDays}) {
    document.currentScript.parentElement.dataset.year = today.getFullYear();
  }
}`;

export function useLoadingScreen(restored: boolean) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!restored) return;
    let active = true;
    const finish = () => {
      if (!active) return;
      active = false;
      clearTimeout(timeout);
      setLoading(false);
    };
    // Decode one copy per piece in the restored set. Stockfish stays lazy.
    const pieces = new Map(
      Array.from(
        document.querySelectorAll<HTMLImageElement>(".board img.piece"),
        (img) => [img.src, img] as const,
      ),
    );
    const minimum = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 720;
    const timeout = window.setTimeout(finish, 3200);
    let delay: number;
    Promise.allSettled([
      ...Array.from(pieces.values(), (img) => img.decode()),
      document.fonts.ready,
    ]).then(() => {
      if (active)
        delay = window.setTimeout(
          finish,
          Math.max(0, minimum - performance.now()),
        );
    });
    return () => {
      active = false;
      clearTimeout(timeout);
      clearTimeout(delay);
    };
  }, [restored]);
  return loading;
}

export function LoadingScreen({ year }: { year: number | null }) {
  return (
    <div
      className="launch"
      data-year={year ?? undefined}
      suppressHydrationWarning
      role="status"
      aria-label="Loading Chessi"
    >
      <script dangerouslySetInnerHTML={{ __html: firstPaint }} />
      <div className="launchFloor" aria-hidden="true" />
      <div className="launchCenter">
        <div className="launchArt" aria-hidden="true">
          <div className="launchBursts">
            <Firework />
            <Firework />
            <Firework />
          </div>
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ "--i": i } as React.CSSProperties} />
          ))}
          <div className="launchKnight" />
        </div>
        <strong>Chessi</strong>
        <div className="launchGreeting">Happy New Year!</div>
        <div className="launchMeter" aria-hidden="true">
          <span />
        </div>
        <p>Setting up the board…</p>
        <noscript>Enable JavaScript to play Chessi.</noscript>
      </div>
    </div>
  );
}
