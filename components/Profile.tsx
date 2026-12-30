import {
  Trophy,
  Gem,
  Zap,
  Flame,
  ChartNoAxesColumnIncreasing,
  History,
  Cpu,
} from "lucide-react";
import { levelProgress, maxLevel } from "../lib/trail";
import { Profile } from "../lib/game";
export function Scores({ s }: { s: Profile }) {
  return (
    <section aria-label="Player scores" className="scores panel">
      <div>
        <Trophy color="#ffca47" fill="#efab24" />
        <span>
          <small>Puzzle Elo</small>
          <b>{s.rating.toLocaleString("en-US")}</b>
        </span>
      </div>
      <div>
        <Gem color="#71d5ff" fill="#328fdb" />
        <span>
          <small>Points</small>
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
      <div className="summary">
        <p>
          Solved <b>{s.solved}</b>
        </p>
        <p>
          Clean solves{" "}
          <b>
            {clean} ({s.solved ? Math.round((clean * 100) / s.solved) : 0}%)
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
              #{r.id} · {r.outcome === "skipped" ? "passed" : r.outcome}{" "}
              <b>
                {r.delta > 0 ? "+" : ""}
                {r.delta} Elo
              </b>
            </summary>
            <p>
              +{r.points} points · +{r.xp} XP
            </p>
            {r.seconds !== undefined && (
              <p>
                {r.puzzleRating} Elo puzzle · {r.seconds}s · {r.mistakes}{" "}
                mistakes
              </p>
            )}
            {r.evaluation && <p>Stockfish · {r.evaluation}</p>}
          </details>
        ))}
      <p className="muted">
        Puzzle Elo starts at 1,000. Harder opponents mean bigger wins and
        smaller losses. Each mistake costs at least 1 Elo. Stockfish can soften
        a near miss. The first hint on a clean puzzle also costs Elo. Assisted
        solves earn fewer points and XP, without a second Elo charge on
        completion. Only your turns count toward the 15 seconds per move target.
      </p>
    </>
  );
}
