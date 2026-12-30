import { RatingChart } from "./RatingChart";
import {
  Trophy,
  Gem,
  Zap,
  Flame,
  ChartNoAxesColumnIncreasing,
  History,
  Cpu,
} from "lucide-react";
import { EloChange, Rewards } from "./ScoreChange";
import { levelProgress, maxLevel } from "../lib/trail";
import { placementSize, type Profile } from "../lib/game";
export function Scores({ s }: { s: Profile }) {
  return (
    <section aria-label="Player scores" className="scores panel">
      <div>
        <Trophy color="#ffca47" fill="#efab24" />
        <span>
          <small>
            {s.history.length < placementSize ? "Placement" : "Puzzle Elo"}
          </small>
          <b>
            {s.history.length < placementSize
              ? s.history.length + "/" + placementSize
              : s.rating.toLocaleString("en-US")}
          </b>
        </span>
      </div>
      <div>
        <Gem color="#71d5ff" fill="#328fdb" />
        <span>
          <small>Gems</small>
          <b>{s.points.toLocaleString("en-US")}</b>
        </span>
      </div>
      <div>
        <Flame color="#ff9253" fill="#ff7036" />
        <span>
          <small>Streak</small>
          <b>{s.streak}</b>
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
          Solved <b>{s.solved}</b>
        </p>
        <p>
          Clean solves{" "}
          <b>
            {clean} (
            {s.history.length
              ? Math.round((clean * 100) / s.history.length)
              : 0}
            %)
          </b>
        </p>
        <p>
          Best streak <b>{best}</b>
        </p>
        <p>
          Total XP <b>{s.xp}</b>
        </p>
      </div>
      <h3>
        <Cpu size={18} /> Stockfish 18
      </h3>
      <div className="summary">
        <p>
          Moves analyzed <b>{s.engineChecks ?? 0}</b>
        </p>
        <p>
          Within 1.5 pawns of the line <b>{s.closeMoves ?? 0}</b>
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
        Your first five rated puzzles estimate your puzzle Elo. Rated puzzles
        change Elo by 2–7, down to 100. Harder puzzles give larger gains and
        smaller losses. A mistake, hint or pass counts as one loss. Stockfish
        feedback and time never change Elo. Clean solves earn 3–5 gems plus XP.
        Aim for 15 seconds per move for full rewards. Retries are unrated.
      </p>
    </>
  );
}
