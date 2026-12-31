import { reducedMotion } from "../lib/motion";
import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  ArrowRight,
  RotateCcw,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Crown,
  Flag,
  House,
  LockKeyhole,
  Star,
  ChartColumn,
  Gem,
} from "lucide-react";
import type { Result } from "../lib/game";
import { EloChange, Rewards } from "./ScoreChange";
import { StreakCelebration } from "./Streak";
import { Fireworks } from "./NewYear";
import { sound } from "../lib/sound";
import { gsap } from "gsap";
import {
  progress,
  stages,
  squareCost,
  xpAt,
  lapXP,
  worlds,
} from "../lib/trail";

import { Globe, tile, worldAt, scenery } from "./Globe";

const stride = 110;
const end = stages * worlds.length - 1;
const scrollPosition = (step: number) => (end - step) * stride;

const skyEffects = (
  <>
    <div className="rays" />
    {Array.from({ length: 12 }, (_, i) => (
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
  </>
);

export function Journey({
  celebrate,
  pawnSrc,
  pawnFilter,
  xp,
  gain,
  streak,
  title,
  result,
  ratingProgress,
  home,
  retry,
  next,
  stats,
}: {
  celebrate: boolean;
  pawnSrc: string;
  pawnFilter?: string;
  xp: number;
  gain: number;
  streak: number;
  title: string;
  result?: Result;
  ratingProgress?: ReactNode;
  home: () => void;
  retry?: () => void;
  next?: () => void;
  stats: () => void;
}) {
  const active = progress(xp);
  const previous = progress(xp - gain);
  const tileXP = squareCost(active.world);
  const localXP = xp % lapXP;
  const lapStart = active.lap * (end + 1);
  const current = active.step - lapStart;
  const crossing = active.world !== previous.world;
  const distance = active.step - previous.step;
  const hopping = previous.step !== active.step;
  const viewport = useRef<HTMLDivElement>(null);
  const [camera, setCamera] = useState(current);
  const position = useRef({ step: current });
  const roll = useRef<ReturnType<typeof gsap.quickTo> | null>(null);
  const flight = useRef<gsap.core.Tween | null>(null);
  const [jump, setJump] = useState(1);
  const [selected, select] = useState<number>();
  useLayoutEffect(() => {
    const el = viewport.current!;
    roll.current = gsap.quickTo(position.current, "step", {
      duration: 0.16,
      ease: "power2.out",
      onUpdate: () => setCamera(position.current.step),
    });
    el.scrollTop = scrollPosition(current);
    return () => {
      roll.current?.tween.kill();
    };
  }, [current]);
  useLayoutEffect(() => {
    if (!hopping || reducedMotion()) return;
    const motion = { t: 0 };
    setJump(0);
    const tween = gsap.to(motion, {
      t: 1,
      delay: crossing ? 0.55 : 0.35,
      duration: crossing ? 1.25 : 0.95,
      ease: "sine.inOut",
      onStart: () => {
        sound("hop");
      },
      onComplete: () => {
        sound(crossing ? "unlock" : "reward");
      },
      onUpdate: () => setJump(motion.t),
    });
    flight.current = tween;
    return () => {
      tween.kill();
    };
  }, [current, hopping, crossing]);
  const previousStep = useRef(current);
  const lastTick = useRef(-Infinity);
  function scroll(step: number) {
    const stage = Math.round(step);
    if (previousStep.current !== stage) {
      previousStep.current = stage;
      const now = performance.now();
      if (now - lastTick.current > 90) {
        sound("step");
        lastTick.current = now;
      }
    }
    select(undefined);
    if (step !== current && jump < 1) flight.current?.progress(1);
    if (reducedMotion() || step === position.current.step) {
      roll.current?.tween.pause();
      position.current.step = step;
      setCamera(step);
    } else {
      roll.current?.(step, position.current.step);
    }
  }
  function travel(step: number) {
    const el = viewport.current!;
    if (Math.abs(step - camera) > 4) {
      // Distant map shortcuts should not spin through hundreds of stages.
      roll.current?.tween.pause();
      position.current.step = step;
      setCamera(step);
      select(undefined);
      const landscape = el.querySelector(".landscape");
      if (landscape && !reducedMotion())
        gsap.fromTo(
          landscape,
          { opacity: 0.3, yPercent: -5 },
          {
            opacity: 1,
            yPercent: 0,
            duration: 0.38,
            ease: "power2.out",
            clearProps: "opacity,transform",
            overwrite: "auto",
          },
        );
    }
    previousStep.current = step;
    el.scrollTop = scrollPosition(step);
    if (jump < 1) flight.current?.progress(1);
  }
  const view = lapStart + camera - (1 - jump) * distance;
  const world = worldAt(Math.round(view));
  const [name] = worlds[world];
  const { world: source, next: destination, blend } = scenery(view);
  function color(index: 1 | 2 | 4) {
    if (!blend) return worlds[source][index];
    return `color-mix(in srgb, ${worlds[source][index]}, ${worlds[destination][index]} ${blend * 100}%)`;
  }
  const level = Math.round(view) % stages;
  const nextWorld = (world + 1) % worlds.length;
  const from = tile(previous.step, view),
    to = tile(active.step, view);
  const arc = Math.sin(jump * Math.PI);
  const first = Math.max(0, Math.ceil(view - 1.5));
  const pawnX = from.x + (to.x - from.x) * jump;
  const groundY = from.y + (to.y - from.y) * jump;
  const selectedXP =
    selected === undefined
      ? 0
      : Math.floor(selected / (end + 1)) * lapXP +
        xpAt(worldAt(selected), selected % stages);
  return (
    <div
      className="atlas"
      style={
        {
          "--sky": color(1),
          "--mist": color(2),
          "--ground": color(4),
        } as CSSProperties
      }
    >
      <div
        className="scrollMap"
        tabIndex={0}
        aria-label="Scroll through journey"
        ref={viewport}
        onScroll={(e) => {
          scroll(
            Math.max(
              0,
              Math.min(end, end - e.currentTarget.scrollTop / stride),
            ),
          );
        }}
      >
        <div style={{ height: "calc(100% + " + end * stride + "px)" }}>
          <section className="journey" aria-label={name + " map"}>
            <div className="landscape">
              <Globe view={view} />
              {skyEffects}
              {celebrate && <Fireworks map />}
              {Array.from({ length: 6 }, (_, n) => {
                const step = first + n;
                if (step > view + 3.75 || step > lapStart + end) return null;
                const i = step % stages;
                const { x, y, scale } = tile(step, view);
                const gate = i === 0 && worldAt(step) !== world;
                const here = step === active.step;
                const earned = step < active.step;
                const launch = jump < 1 && step === previous.step;
                const label =
                  "Stage " +
                  (i + 1) +
                  (here ? " current" : earned ? " complete" : " locked");
                return (
                  <button
                    key={step}
                    className={
                      "tile " +
                      (here || launch ? "here" : earned ? "earned" : "")
                    }
                    data-sound={gate ? "travel" : "select"}
                    aria-label={label}
                    title={
                      gate ? "Travel to " + worlds[worldAt(step)][0] : undefined
                    }
                    style={
                      {
                        left: x + "%",
                        top: y + "%",
                        zIndex: stages - n,
                        "--scale": scale,
                      } as CSSProperties
                    }
                    onClick={() => {
                      if (gate) travel(worldAt(step) * stages);
                      else select(selected === step ? undefined : step);
                    }}
                  >
                    <span>
                      {here || launch ? null : earned ? (
                        <Check />
                      ) : i === stages - 1 ? (
                        <Crown />
                      ) : (
                        i + 1
                      )}
                    </span>
                    {gate && !here && <Flag className="treasure" />}
                    {!here && !earned && (i + 1) % 5 === 0 && (
                      <Gem className="treasure" />
                    )}
                  </button>
                );
              })}
              {view >= lapStart + end - 2 && (
                <div
                  className="finishSign"
                  style={{ top: tile(lapStart + end + 1, view).y + "%" }}
                >
                  <Flag aria-hidden="true" /> End of map
                </div>
              )}
              {jump < 1 && (
                <div
                  className="landingShadow"
                  style={{
                    left: pawnX + "%",
                    top: groundY + "%",
                    opacity: arc * 0.45,
                  }}
                />
              )}
              {active.step >= view - 1.5 && active.step <= view + 3.75 && (
                <div
                  className="walker"
                  style={{
                    backgroundImage: `url(${pawnSrc})`,
                    filter: pawnFilter
                      ? pawnFilter + " drop-shadow(0 1cqw .4cqw #492d0959)"
                      : undefined,
                    left: pawnX + "%",
                    top: groundY - arc * (crossing ? 20 : 12) + "%",
                    width:
                      19 *
                        (from.scale * (1 - jump) +
                          to.scale * jump +
                          arc * 0.13) +
                      "%",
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
              <button
                data-sound="close"
                onClick={home}
                aria-label={next ? "Home" : "Back to start"}
                title="Home"
              >
                <House size={20} />
              </button>
              <div className="worldTitle">
                <button
                  data-sound="travel"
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
                  <h2 key={name}>{name}</h2>
                  <div className="mapInfo">
                    {active.lap > 0 && <span>Lap {active.lap + 1} · </span>}
                    {selected === undefined &&
                      world === active.world &&
                      !(crossing && jump < 1) && (
                        <span title={`Map ${world + 1} of ${worlds.length}`}>
                          Map {world + 1} ·{" "}
                        </span>
                      )}
                    <span role="status">
                      {selected !== undefined ? (
                        "Stage " +
                        ((selected % stages) + 1) +
                        " · " +
                        (selected > active.step
                          ? selectedXP - xp + " XP to unlock"
                          : selected === active.step
                            ? "Current"
                            : "Complete")
                      ) : jump < 1 && crossing ? (
                        worlds[previous.world][0] +
                        " → " +
                        worlds[active.world][0]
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
                    </span>
                  </div>
                </div>
                <button
                  data-sound="travel"
                  aria-label="Next map"
                  onClick={() => travel(nextWorld * stages)}
                >
                  <ChevronRight />
                </button>
              </div>
              <button
                data-sound="open"
                aria-label="Statistics"
                title="Statistics"
                onClick={stats}
              >
                <ChartColumn size={21} />
              </button>
            </div>
            <div className="mapCard">
              {next && (
                <div
                  className="resultSummary"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <div>
                    <h2>{jump < 1 && crossing ? "Puzzle solved!" : title}</h2>
                    {streak > 0 && <StreakCelebration count={streak} />}
                    {result && <EloChange delta={result.delta} />}
                  </div>
                  <div>
                    {ratingProgress ? (
                      <span className="ratingProgress">{ratingProgress}</span>
                    ) : (
                      <span>Unrated retry</span>
                    )}
                    {result && (result.points > 0 || result.xp > 0) && (
                      <Rewards points={result.points} xp={result.xp} />
                    )}
                  </div>
                </div>
              )}
              <div
                className="mapXP"
                onAnimationStart={(e) => {
                  if (e.animationName === "fillUp") sound("meter");
                }}
              >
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
                <button
                  data-sound="travel"
                  aria-label="Find my pawn"
                  title="Find my pawn"
                  onClick={() => travel(current)}
                >
                  <Crosshair size={19} />
                </button>
              </div>
              {next && retry && (
                <div className="controls">
                  <button className="primary" data-sound="start" onClick={next}>
                    Next puzzle <ArrowRight />
                  </button>
                  <button
                    className="tool retry"
                    data-sound="retry"
                    onClick={retry}
                    title="Replay without changing scores"
                  >
                    <RotateCcw /> Retry
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
