import { defaultMotion, motionQuery } from "../lib/motion";
import { useEffect, useState } from "react";
import { newYearDays, newYearStart } from "../lib/season";
import { Firework } from "./NewYear";
import "./loading.css";

// Static exports have no request-time local clock. Choose the first paint
// before the app bundle arrives. useNewYear takes over after hydration.
const loadMs = 800;
const firstPaint = `{
  const splash = document.currentScript.parentElement;
  let motion = "${defaultMotion}";
  try {
    const saved = JSON.parse(localStorage.getItem("chessi.v1.settings"))?.motion;
    if (saved === "reduced" || (saved === "system" && window.matchMedia?.("${motionQuery}")?.matches)) {
      motion = "reduced";
    }
  } catch {}
  document.documentElement.dataset.motion = motion;
  splash.dataset.loading = "true";
  setTimeout(() => {
    let timeout;
    function finish() {
      clearTimeout(timeout);
      splash.removeEventListener("animationend", onEnd);
      delete splash.dataset.loading;
      splash.dispatchEvent(new Event("chessi-ready"));
    }
    function onEnd(event) {
      if (event.target === splash && event.animationName === "launch-fade") finish();
    }
    splash.dataset.revealing = "true";
    if (motion === "reduced") return finish();
    splash.addEventListener("animationend", onEnd);
    // Keep play available if the browser suppresses CSS animations.
    timeout = setTimeout(finish, 1800);
  }, ${loadMs});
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
    // Give the pieces their full entrance even if the first timer ran late.
    // On a slow download the exported splash may already be finished.
    const splash = document.querySelector(".launch[data-loading]");
    const finish = () => setLoading(false);
    if (!splash) return finish();
    splash.addEventListener("chessi-ready", finish);
    return () => splash.removeEventListener("chessi-ready", finish);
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
