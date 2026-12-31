import { reducedMotion } from "../lib/motion";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";

function flameColor(count: number) {
  if (count >= 20) return "#329aff";
  if (count >= 10) return "#fffaf0";
  if (count >= 5) return "#ffcf29";
  if (count >= 3) return "#ff871f";
  return count ? "#ff4139" : "#b26561";
}

export function StreakFlame({ count }: { count: number }) {
  return (
    <svg
      className="streakFlame"
      aria-hidden="true"
      viewBox="0 0 40 48"
      width="24"
      height="28"
      style={{ color: flameColor(count) }}
    >
      <path
        className="flameBody"
        fill="currentColor"
        d="M20 46 C4 46 0 31 7 18 Q8 25 13 25 C9 16 23 12 17 2 Q32 8 28 23 Q33 21 33 15 C43 31 35 46 20 46Z"
      />
      <path
        fill={count >= 10 ? "#93dfff" : "white"}
        opacity=".32"
        d="M20 45 C6 44 6 31 12 26 Q13 31 16 31 Q15 21 23 15 Q22 22 28 28 C33 35 29 45 20 45Z"
      />
      <path
        className="flameCore"
        fill="#fffae2"
        d="M20 45 C13 45 11 38 16 33 Q20 29 20 25 C23 30 32 42 20 45Z"
      />
    </svg>
  );
}

export function StreakCelebration({ count }: { count: number }) {
  const [celebrating, setCelebrating] = useState(true);
  const badge = useRef<HTMLSpanElement>(null);
  const overlay = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = overlay.current!;
    const target = badge.current!.querySelector("span")!;
    if (reducedMotion()) {
      setCelebrating(false);
      return;
    }
    const hero = root.querySelector("div")!;
    const flame = hero.querySelector("svg")!;
    // Measure at departure, after the map's own entrance has settled.
    const motion = gsap.context(() => {
      gsap
        .timeline({ delay: 0.25, onComplete: () => setCelebrating(false) })
        .to(root, { opacity: 1, duration: 0.18 }, 0)
        .from(
          hero,
          { scale: 0.2, rotation: -16, duration: 0.42, ease: "back.out(1.8)" },
          0,
        )
        .fromTo(
          flame,
          { color: flameColor(count - 1) },
          {
            color: gsap.utils.interpolate(flameColor(count), "#fff7d4", 0.35),
            duration: 0.26,
          },
          0,
        )
        .to(flame, { color: flameColor(count), duration: 0.36 }, 0.26)
        .from(
          root.querySelector("strong"),
          { opacity: 0, y: 10, duration: 0.22 },
          0.14,
        )
        .to(root.querySelector("strong"), { opacity: 0, duration: 0.14 }, 0.78)
        .to(
          hero,
          {
            x: () =>
              target.getBoundingClientRect().left +
              target.offsetWidth / 2 -
              innerWidth / 2,
            y: () =>
              target.getBoundingClientRect().top +
              target.offsetHeight / 2 -
              innerHeight / 2,
            scale: () =>
              target.offsetWidth / hero.getBoundingClientRect().width,
            duration: 0.46,
            ease: "power3.inOut",
          },
          0.82,
        )
        .to(root, { opacity: 0, duration: 0.25 }, 1.08)
        .fromTo(
          badge.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.15 },
          1.15,
        );
    });
    return () => motion.revert();
  }, [count]);

  return (
    <span
      className="streakBadge"
      ref={badge}
      aria-label={count + "-puzzle streak"}
      role="img"
    >
      <span>
        <StreakFlame count={count} />
      </span>
      {count}
      {celebrating &&
        createPortal(
          <div className="streakOverlay" ref={overlay} aria-hidden="true">
            <div>
              <StreakFlame count={count} />
              <strong>{count}</strong>
            </div>
          </div>,
          document.body,
        )}
    </span>
  );
}
