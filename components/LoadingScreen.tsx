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

function Knight() {
  return (
    <svg viewBox="0 0 240 224" className="launchKnight" aria-hidden="true">
      <defs>
        <linearGradient id="bevel" x2="0" y2="1">
          <stop stopColor="var(--shine)" />
          <stop offset=".54" stopColor="var(--face)" />
          <stop offset="1" stopColor="var(--edge)" />
        </linearGradient>
        <linearGradient id="plinth">
          <stop stopColor="var(--edge)" />
          <stop offset=".48" stopColor="var(--face)" />
          <stop offset=".53" stopColor="var(--edge)" />
          <stop offset="1" stopColor="var(--shade)" />
        </linearGradient>
        <path
          id="tileShape"
          d="M24 156 111 118Q120 114 129 118L216 156Q227 161 216 167L129 206Q120 210 111 206L24 167Q13 161 24 156Z"
        />
        <path
          id="knightShape"
          d="M8 42v-4h32v4zM7 35q1-6 9-10l8-7-9 3-6 7-7-5 3-6 10-9-1-7 9 4 6-4 1 6q12 5 11 28h-6q1-16-8-21 6 10 4 21z"
        />
      </defs>
      <path
        fill="url(#plinth)"
        d="M18 161H222V173Q222 177 216 180L129 219Q120 223 111 219L24 180Q18 177 18 173Z"
      />
      <use
        href="#tileShape"
        fill="#27374c"
        stroke="url(#bevel)"
        strokeWidth="4"
      />
      <path
        d="M33 161 120 124V161ZM120 161H207L120 200Z"
        fill="var(--shine)"
        opacity=".13"
      />
      <ellipse cx="120" cy="171" rx="64" ry="11" fill="#080e21" opacity=".48" />
      <g className="launchPiece">
        <g transform="translate(37 8) scale(3.58)" strokeLinejoin="round">
          <use
            href="#knightShape"
            y="1.7"
            fill="var(--shade)"
            stroke="var(--shade)"
            strokeWidth="1.15"
          />
          <use
            href="#knightShape"
            fill="url(#bevel)"
            stroke="var(--shine)"
            strokeWidth=".7"
          />
          <circle cx="17" cy="13" r="2" fill="#18223a" />
        </g>
      </g>
    </svg>
  );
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
          <Knight />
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
