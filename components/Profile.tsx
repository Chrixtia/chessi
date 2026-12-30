import {
  Trophy,
  Gem,
  Zap,
  Flame,
  ChartNoAxesColumnIncreasing,
  History,
} from "lucide-react";
import { Profile, lookup, solution } from "../lib/game";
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
  return (
    <div className="level">
      <div className="flex items-center justify-between mb-2">
        <b>Level {1 + Math.floor(s.xp / 100)}</b>
        <span className="flex items-center gap-1">
          <Zap size={16} fill="currentColor" /> {s.xp % 100} / 100 XP
        </span>
      </div>
      <div className="track">
        <div style={{ width: (s.xp % 100) + "%" }} />
      </div>
    </div>
  );
}
export function Stats({ s }: { s: Profile }) {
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
          <b>{s.history.filter((r) => r.outcome === "clean").length}</b>
        </p>
        <p>
          Total XP <b>{s.xp}</b>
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
              #{r.id} · {r.outcome}{" "}
              <b>
                {r.delta > 0 ? "+" : ""}
                {r.delta} Elo
              </b>
            </summary>
            <p>
              +{r.points} points · +{r.xp} XP
            </p>
            <p>Solution: {solution(lookup(r.id)!)}</p>
          </details>
        ))}
      <p className="muted">
        Chessi estimates your puzzle strength using Elo and local Stockfish
        analysis. Hints and mistakes end your streak. Close moves can reduce the
        Elo loss. Results stay in this browser.
      </p>
    </>
  );
}
