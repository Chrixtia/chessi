import { reducedMotion } from "../lib/motion";
import { useLayoutEffect, useState } from "react";
import { gsap } from "gsap";
import { StreakFlame } from "./Streak";
import { RatingChart } from "./RatingChart";
import {
  Trophy,
  Gem,
  Zap,
  ChartNoAxesColumnIncreasing,
  History,
} from "lucide-react";
import { EloChange, Rewards } from "./ScoreChange";
import { levelProgress, maxLevel } from "../lib/trail";
import { placementEnd, placementSize, type Profile } from "../lib/game";

function Count({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  useLayoutEffect(() => {
    if (reducedMotion()) {
      setShown(value);
      return;
    }
    const counter = { n: 0 };
    setShown(0);
    const tween = gsap.to(counter, {
      n: value,
      duration: 0.65,
      ease: "power2.out",
      onUpdate: () => setShown(Math.round(counter.n)),
    });
    return () => {
      tween.kill();
    };
  }, [value]);
  return shown.toLocaleString("en-US");
}

function Scores({ s }: { s: Profile }) {
  const placing = !placementEnd(s);
  return (
    <section aria-label="Player scores" className="scores panel">
      <div>
        <Trophy color="#ffca47" fill="#efab24" />
        <span>
          <small>
            {placing
              ? `Placement ${s.history.length}/${placementSize}`
              : "Puzzle Elo"}
          </small>
          <b>
            {placing ? (
              "≈" + s.rating.toLocaleString("en-US")
            ) : (
              <Count value={s.rating} />
            )}
          </b>
        </span>
      </div>
      <div>
        <Gem color="#71d5ff" fill="#328fdb" />
        <span>
          <small>Gems</small>
          <b>
            <Count value={s.points} />
          </b>
        </span>
      </div>
      <div>
        <StreakFlame count={s.streak} />
        <span>
          <small>Streak</small>
          <b>
            <Count value={s.streak} />
          </b>
        </span>
      </div>
    </section>
  );
}
export function Level({ s }: { s: Profile }) {
  const { level, earned, required } = levelProgress(s.xp);
  return (
    <div className="level">
      <div className="flex items-center justify-between mb-2">
        <b>Level {level}</b>
        <span className="flex items-center gap-1">
          <Zap size={16} fill="currentColor" />{" "}
          {level === maxLevel ? "Max level" : earned + " / " + required + " XP"}
        </span>
      </div>
      <div className="track">
        <div style={{ width: (earned / required) * 100 + "%" }} />
      </div>
    </div>
  );
}
export function Stats({ s }: { s: Profile }) {
  let best = 0,
    streak = 0,
    clean = 0;
  for (const result of s.history) {
    if (result.outcome === "clean") {
      clean++;
      best = Math.max(best, ++streak);
    } else streak = 0;
  }
  return (
    <>
      <h2>
        <ChartNoAxesColumnIncreasing /> Statistics
      </h2>
      <Scores s={s} />
      <Level s={s} />
      <RatingChart s={s} />
      <div className="summary">
        <p>
          Solved{" "}
          <b>
            <Count value={s.solved} />
          </b>
        </p>
        <p>
          Clean solves{" "}
          <b>
            <Count value={clean} /> (
            {s.history.length
              ? Math.round((clean * 100) / s.history.length)
              : 0}
            %)
          </b>
        </p>
        <p>
          Best streak{" "}
          <b>
            <Count value={best} />
          </b>
        </p>
        <p>
          Total XP{" "}
          <b>
            <Count value={s.xp} />
          </b>
        </p>
        <p>
          Moves analyzed{" "}
          <b>
            <Count value={s.engineChecks ?? 0} />
          </b>
        </p>
        <p>
          Within 1.5 pawns of the line{" "}
          <b>
            <Count value={s.closeMoves ?? 0} />
          </b>
        </p>
      </div>
      <h3>
        <History size={18} /> Recent puzzles
      </h3>
      {!s.history.length && (
        <p className="muted">Finish a puzzle to see your results here.</p>
      )}
      {s.history
        .slice(-10)
        .reverse()
        .map((r, i) => (
          <details key={i}>
            <summary>
              <span className="historyLabel">
                <b>#{r.id}</b>
                <span>
                  {r.passed
                    ? "Failed (pass)"
                    : r.outcome === "skipped"
                      ? "Passed"
                      : r.outcome}
                </span>
              </span>
              <EloChange delta={r.delta} />
            </summary>
            <p>
              <Rewards points={r.points} xp={r.xp} />
            </p>
            {r.seconds !== undefined && (
              <p>
                {r.puzzleRating} Elo puzzle · {r.seconds}s · {r.mistakes}{" "}
                {r.mistakes === 1 ? "mistake" : "mistakes"}
              </p>
            )}
            {r.evaluation && <p>Stockfish · {r.evaluation}</p>}
          </details>
        ))}
      <p className="muted">
        The first five rated puzzles estimate your Elo. Each result updates the
        estimate using the difficulty of all puzzles played so far. After
        placement, Elo changes by 2–7 per puzzle, down to 100. A mistake, hint
        or pass counts as one loss. Stockfish feedback and time never change
        Elo. Clean solves earn 3–5 gems plus XP. Aim for 15 seconds per move for
        full rewards. Retries are unrated.
      </p>
    </>
  );
}
