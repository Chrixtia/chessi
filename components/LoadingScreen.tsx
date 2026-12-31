import { reducedMotion, motionQuery } from "../lib/motion";
import { useEffect, useState } from "react";
import { newYearDays, newYearStart } from "../lib/season";
import { Firework } from "./NewYear";
import "./loading.css";

// Static exports have no request-time local clock. Choose the first paint
// before the app bundle arrives. useNewYear takes over after hydration.
const loadMs = 800;
const firstPaint = `{
  const splash = document.currentScript.parentElement;
  let motion;
  try { motion = JSON.parse(localStorage.getItem("chessi.v1.settings"))?.motion; } catch {}
  document.documentElement.dataset.motion = motion === "full" || motion === "reduced"
    ? motion : window.matchMedia?.("${motionQuery}")?.matches ? "reduced" : "full";
  performance.mark("chessi-launch");
  setTimeout(() => { splash.dataset.revealing = "true"; }, ${loadMs});
  const today = new Date();
  if (today.getMonth() === 11 && today.getDate() >= ${newYearStart}) {
    splash.dataset.year = today.getFullYear() + 1;
  } else if (today.getMonth() === 0 && today.getDate() <= ${newYearDays}) {
    splash.dataset.year = today.getFullYear();
  }
}`;

export function useLoadingScreen(restored: boolean) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!restored) return;
    // The exported splash starts the animation independently of hydration.
    // Enable play once both the entrance and settings restoration are done.
    const start =
      performance.getEntriesByName("chessi-launch")[0]?.startTime ?? 0;
    const reduced = reducedMotion();
    const end = start + loadMs + (reduced ? 0 : 760);
    const timer = window.setTimeout(
      () => setLoading(false),
      Math.max(0, end - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [restored]);
  return loading;
}

export function LoadingScreen({ year }: { year: number | null }) {
  return (
    <div
      className="launch"
      style={{ "--load-time": loadMs + "ms" } as React.CSSProperties}
      data-year={year ?? undefined}
      suppressHydrationWarning
      role="status"
      aria-label="Loading Chessi"
    >
      <script dangerouslySetInnerHTML={{ __html: firstPaint }} />
      <div className="launchFloor" aria-hidden="true" />
      <div className="launchCenter">
        <div className="launchBursts" aria-hidden="true">
          <Firework />
          <Firework />
          <Firework />
        </div>
        <strong aria-label="Chessi">
          {[..."Chessi"].map((letter, i) => (
            <span
              key={i}
              aria-hidden="true"
              style={{ animationDelay: i * 48 + "ms" }}
            >
              {letter}
            </span>
          ))}
        </strong>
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
