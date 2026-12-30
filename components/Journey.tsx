import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Crown,
  Flag,
  LockKeyhole,
  Star,
  ChartColumn,
  Gem,
} from "lucide-react";
import { gsap } from "gsap";
import {
  progress,
  stages,
  squareCost,
  xpAt,
  lapXP,
  worlds,
} from "../lib/trail";

import { Globe, tile } from "./Globe";

const stride = 110;
const end = stages * worlds.length - 1;
const scrollPosition = (step: number) => (end - step) * stride;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Journey({
  pawnFilter,
  xp,
  gain,
  title,
  reward,
  next,
  stats,
}: {
  pawnFilter?: string;
  xp: number;
  gain: number;
  title: string;
  reward: string;
  next: () => void;
  stats: () => void;
}) {
  const active = progress(xp);
  const previous = progress(xp - gain);
  const tileXP = squareCost(active.world);
  const localXP = xp % lapXP;
  const current = active.world * stages + active.stage;
  const hopping = previous.step !== active.step;
  const viewport = useRef<HTMLDivElement>(null);
  const [camera, setCamera] = useState(current);
  const [jump, setJump] = useState(1);
  const [selected, select] = useState<number>();
  useLayoutEffect(() => {
    const el = viewport.current!;
    el.scrollTop = scrollPosition(current);
    if (!hopping || reduced()) return;
    const motion = { t: 0 };
    setJump(0);
    const tween = gsap.to(motion, {
      t: 1,
      delay: 0.35,
      duration: 0.95,
      ease: "power2.inOut",
      onUpdate: () => setJump(motion.t),
    });
    return () => {
      tween.kill();
    };
  }, [current, hopping]);
  function travel(step: number) {
    viewport.current?.scrollTo({
      top: scrollPosition(step),
      behavior:
        reduced() || Math.abs(step - camera) >= stages ? "instant" : "smooth",
    });
  }
  const world = Math.floor((camera + 0.5) / stages);
  const offset = world * stages;
  const [name, sky, mist] = worlds[world];
  const view = camera - offset - (1 - jump);
  const level = Math.round(camera) - offset;
  const nextWorld = (world + 1) % worlds.length;
  const gate = tile(stages, view);
  const pawnStep = active.stage;
  const from = tile(pawnStep - 1, view),
    to = tile(pawnStep, view);
  const arc = Math.sin(jump * Math.PI);
  return (
    <div
      className="atlas"
      style={
        {
          "--sky": sky,
          "--mist": mist,
          "--ground": worlds[world][4],
        } as CSSProperties
      }
    >
      <div
        className="scrollMap"
        tabIndex={0}
        aria-label="Scroll through journey"
        ref={viewport}
        onScroll={(e) => {
          setCamera(
            Math.max(
              0,
              Math.min(end, end - e.currentTarget.scrollTop / stride),
            ),
          );
          select(undefined);
        }}
      >
        <div style={{ height: "calc(100% + " + end * stride + "px)" }}>
          <section className="journey" aria-label={name + " map"}>
            <div className="landscape" key={world}>
              <Globe world={world} view={view} />
              <div className="rays" />
              {Array.from({ length: 28 }, (_, i) => (
                <i
                  className="spark"
                  key={i}
                  style={{
                    left: ((i * 37) % 99) + "%",
                    top: 20 + ((i * 43) % 76) + "%",
                    animationDelay: -i * 0.37 + "s",
                  }}
                />
              ))}
              {Array.from({ length: stages }, (_, i) => {
                if (i < view - 1.5 || i > view + 3.75) return null;
                const { x, y, scale } = tile(i, view);
                const here = offset + i === current;
                const earned = offset + i < current;
                const label =
                  "Stage " +
                  (i + 1) +
                  (here ? " current" : earned ? " complete" : " locked");
                return (
                  <button
                    key={i}
                    className={
                      "tile " + (here ? "here" : earned ? "earned" : "")
                    }
                    aria-label={label}
                    style={
                      {
                        left: x + "%",
                        top: y + "%",
                        zIndex: stages - i,
                        "--scale": scale,
                      } as CSSProperties
                    }
                    onClick={() => select(selected === i ? undefined : i)}
                  >
                    <span>
                      {here ? null : earned ? (
                        <Check />
                      ) : i === stages - 1 ? (
                        <Crown />
                      ) : (
                        i + 1
                      )}
                    </span>
                    {!here && !earned && (i + 1) % 5 === 0 && (
                      <Gem className="treasure" />
                    )}
                  </button>
                );
              })}
              {view >= stages - 3 && (
                <button
                  className="gate"
                  style={{ top: gate.y + "%" }}
                  onClick={() => travel(nextWorld * stages)}
                >
                  <Flag fill="currentColor" size={16} />
                  {worlds[nextWorld][0]} <ArrowRight size={16} />
                </button>
              )}
              {world === active.world &&
                pawnStep >= view - 1.5 &&
                pawnStep <= view + 3.75 && (
                  <div
                    className="walker"
                    style={{
                      filter: pawnFilter
                        ? pawnFilter + " drop-shadow(0 1cqw .4cqw #492d0959)"
                        : undefined,
                      left: from.x + (to.x - from.x) * jump + "%",
                      top: from.y + (to.y - from.y) * jump - arc * 12 + "%",
                      width: 19 * to.scale + "%",
                      transform:
                        "translate(-50%,-83%) rotate(" + arc * 9 + "deg)",
                    }}
                  >
                    <ChevronDown />
                  </div>
                )}
              {hopping && jump === 1 && camera === current && (
                <div
                  className="burst"
                  style={{ left: to.x + "%", top: to.y + "%" }}
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <Star key={i} style={{ rotate: i * 30 + "deg" }} />
                  ))}
                </div>
              )}
            </div>
            <div className="mapTop">
              <div className="worldTitle">
                <button
                  aria-label="Previous map"
                  onClick={() =>
                    travel(
                      ((world + worlds.length - 1) % worlds.length) * stages,
                    )
                  }
                >
                  <ChevronLeft />
                </button>
                <div>
                  <small>
                    <Flag size={14} /> Map {world + 1} of {worlds.length}
                    {active.lap > 0 ? " · Lap " + (active.lap + 1) : ""}
                  </small>
                  <h2>{name}</h2>
                </div>
                <button
                  aria-label="Next map"
                  onClick={() => travel(nextWorld * stages)}
                >
                  <ChevronRight />
                </button>
              </div>
              <div className="mapStatus" role="status">
                {selected !== undefined ? (
                  "Stage " +
                  (selected + 1) +
                  " · " +
                  (offset + selected > current
                    ? xpAt(world, selected) - localXP + " XP to unlock"
                    : offset + selected === current
                      ? "Current"
                      : "Complete")
                ) : world > active.world ? (
                  <>
                    <LockKeyhole size={15} />
                    {xpAt(world) - localXP} XP to unlock
                  </>
                ) : world < active.world ? (
                  "Map complete"
                ) : (
                  "Stage " + (level + 1) + " of " + stages
                )}
              </div>
            </div>
            <div className="mapCard">
              <div>
                <h2>{title}</h2>
                <p>{reward}</p>
              </div>
              <div className="mapXP">
                <Star fill="currentColor" size={17} />
                {xp} XP
                <div className="track">
                  <span
                    style={{
                      width:
                        jump < 1
                          ? "100%"
                          : (active.remainder / tileXP) * 100 + "%",
                    }}
                  />
                </div>
                <span>
                  {jump < 1 ? squareCost(previous.world) : active.remainder} /{" "}
                  {jump < 1 ? squareCost(previous.world) : tileXP} XP
                </span>
              </div>
              <div className="controls">
                <button className="primary" onClick={next}>
                  {gain ? "Next puzzle" : "Back to start"} <ArrowRight />
                </button>
                <button
                  className="tool"
                  aria-label="Find my pawn"
                  title="Find my pawn"
                  onClick={() => travel(current)}
                >
                  <Crosshair />
                </button>
                <button
                  className="tool"
                  aria-label="Statistics"
                  onClick={stats}
                >
                  <ChartColumn />
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
