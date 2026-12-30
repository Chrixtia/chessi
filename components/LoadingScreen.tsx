import { useEffect, useState } from "react";
import { newYearDays } from "../lib/season";
import { Firework } from "./NewYear";
import "./loading.css";

// Static exports have no request-time local clock. Choose the first paint
// before the app bundle arrives. useNewYear takes over after hydration.
const loadMs = 2500;
const firstPaint = `{
  performance.mark("chessi-launch");
  const today = new Date();
  if (today.getMonth() === 0 && today.getDate() <= ${newYearDays}) {
    document.currentScript.parentElement.dataset.year = today.getFullYear();
  }
}`;

export function useLoadingScreen(restored: boolean) {
  const [stage, setStage] = useState<"loading" | "revealing" | "ready">(
    "loading",
  );
  useEffect(() => {
    if (!restored || stage === "ready") return;
    // Count from the exported splash, including time spent hydrating.
    const start =
      performance.getEntriesByName("chessi-launch")[0]?.startTime ?? 0;
    const revealing = stage === "revealing";
    const timer = window.setTimeout(
      () => {
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        setStage(revealing || reduced ? "ready" : "revealing");
      },
      revealing ? 760 : Math.max(0, start + loadMs - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [restored, stage]);
  return stage;
}

export function LoadingScreen({
  year,
  revealing,
}: {
  year: number | null;
  revealing: boolean;
}) {
  return (
    <div
      className="launch"
      data-revealing={revealing || undefined}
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
