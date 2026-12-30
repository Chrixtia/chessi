"use client";
import { useEffect, useState, useMemo, useRef } from "react";
import { gsap } from "gsap";
import {
  Puzzle as PuzzleIcon,
  Settings,
  ChartNoAxesColumnIncreasing,
  Volume2,
  VolumeX,
  Map as MapIcon,
  ArrowRightLeft,
  Maximize,
  Minimize,
  Lightbulb,
  SkipForward,
  ArrowRight,
  List,
  Eye,
  ChevronRight,
  Activity,
  History,
} from "lucide-react";
import { Board } from "../components/Board";

import { Journey } from "../components/Journey";
import { Level, Scores, Stats } from "../components/Profile";
import { Dialog } from "../components/Dialog";
import {
  type Profile,
  initial,
  loadProfile,
  match,
  position,
  solution,
  finish,
  assist,
} from "../lib/game";
import { judge } from "../lib/engine";

const defaults = { sound: true, coords: true, theme: "Forest" };
type Modal = "" | "Map" | "Stats" | "Settings" | "Skip puzzle" | "Review";
type Phase = "play" | "reply" | "thinking" | "mistake" | "won" | "skipped";
const key = "chessi.v1";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let audio: AudioContext | undefined;
function tick(win = false) {
  if (!window.AudioContext) return;
  const a = (audio ??= new AudioContext());
  for (const [i, f] of (win ? [523, 659, 784] : [270]).entries()) {
    const osc = a.createOscillator(),
      gain = a.createGain(),
      time = a.currentTime + 0.09 * i;
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(gain).connect(a.destination);
    osc.start(time);
    osc.stop(time + 0.12);
  }
}
export default function Home() {
  const [profile, setProfile] = useState(initial);
  const [p, setPuzzle] = useState(() => match(initial));
  const [prefs, setPrefs] = useState(defaults);
  const [modal, show] = useState<Modal>("");
  const [phase, setPhase] = useState<Phase>("play");
  const [index, setIndex] = useState(1);
  const [wrong, setWrong] = useState("");
  const [feedback, setFeedback] = useState("");
  const [hint, setHint] = useState("");
  const [invert, flip] = useState(false);
  const [focus, expand] = useState(false);
  const [storageError, warn] = useState(false);
  const [started, start] = useState(false);
  const [ready, setReady] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const game = useMemo(() => {
    const g = position(p, index);
    if (wrong) g.move(wrong);
    return g;
  }, [index, p, wrong]);
  const black = p.fen.split(" ")[1] === "w";
  const won = phase === "won",
    done = won || phase === "skipped";
  const busy = phase === "thinking" || phase === "reply";
  const result = profile.history.at(-1);
  const missed = phase === "mistake" || phase === "thinking";
  useEffect(() => {
    try {
      const s = loadProfile(localStorage.getItem(key));
      setProfile(s);
      setPuzzle(match(s));
      const options = JSON.parse(
        localStorage.getItem(key + ".settings") || "{}",
      );
      setPrefs({ ...defaults, ...options });
    } catch {
      warn(true);
    }
    setReady(true);
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        expand(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(profile));
      localStorage.setItem(key + ".settings", JSON.stringify(prefs));
    } catch {
      warn(true);
    }
  }, [profile, prefs, ready]);
  useEffect(() => {
    if (
      panel.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const motion = gsap.fromTo(
        panel.current,
        { y: 5, opacity: 0.7 },
        { y: 0, opacity: 1, duration: 0.25 },
      );
      return () => {
        motion.kill();
      };
    }
  }, [phase, p]);
  function next() {
    setPuzzle(match(profile));
    setIndex(1);
    setPhase("play");
    setHint("");
    setWrong("");
    flip(false);
  }
  async function play(uci: string) {
    if (phase !== "play") return;
    start(true);
    const test = position(p, index);
    test.move(uci);
    setHint("");
    if (prefs.sound) tick();
    if (uci !== p.moves[index] && !test.isCheckmate()) {
      setWrong(uci);
      setPhase("thinking");
      // Record the miss even if the tab closes while Stockfish is loading.
      setProfile(assist(profile, p));
      let credit = 0;
      try {
        const verdict = await judge(game.fen(), uci, p.moves[index]);
        setFeedback(verdict.text);
        credit = verdict.credit;
      } catch {
        setFeedback(
          "Stockfish unavailable. Try the puzzle line or use a hint.",
        );
      }
      setProfile(assist(profile, p, credit));
      setPhase("mistake");
      return;
    }
    if (index === p.moves.length - 1 || test.isCheckmate()) {
      if (uci === p.moves[index]) setIndex(index + 1);
      else setWrong(uci);
      setProfile(finish(profile, p));
      setPhase("won");
      if (prefs.sound) tick(true);
    } else {
      setPhase("reply");
      setIndex(index + 1);
      await wait(480);
      setIndex(index + 2);
      setPhase("play");
      if (prefs.sound) tick();
    }
  }
  function giveHint() {
    start(true);
    setProfile(assist(profile, p));
    setHint(p.moves[index].slice(0, hint ? 4 : 2));
  }
  const turn = black ? "Black" : "White";
  const title = won
    ? "Puzzle solved!"
    : phase === "skipped"
      ? "Puzzle skipped"
      : phase === "thinking"
        ? "Analyzing move…"
        : missed
          ? "Try another move"
          : phase === "reply"
            ? "Good move!"
            : turn + " to move";
  const subtitle =
    won && result
      ? `${result.delta >= 0 ? "+" : ""}${result.delta} Elo  ·  +${result.points} points  ·  +${result.xp} XP`
      : done
        ? solution(p)
        : phase === "thinking"
          ? "Stockfish is checking your move."
          : missed
            ? feedback
            : phase === "reply"
              ? "Opponent is responding…"
              : hint.length === 4
                ? "Play the highlighted move."
                : hint
                  ? "Move the highlighted piece."
                  : index > 1
                    ? "Keep going. Find the next move."
                    : started
                      ? "Find the best move."
                      : "Solve the puzzle to advance along the path.";
  return (
    <div className={"app " + prefs.theme + (focus ? " focusMode" : "")}>
      <header>
        <div className="bar">
          <a href="./" className="brand">
            <img src="/knight.svg" alt="" />
            Chessi
          </a>
          <nav>
            <button
              className="current"
              onClick={() => {
                show("");
                expand(false);
                window.scrollTo(0, 0);
              }}
            >
              <PuzzleIcon />
              Puzzles
            </button>
            <button onClick={() => show("Map")}>
              <MapIcon />
              Map
            </button>
            <button onClick={() => show("Stats")}>
              <ChartNoAxesColumnIncreasing />
              Stats
            </button>
          </nav>
          <Scores s={profile} />
          <div className="actions">
            <button
              className="tool"
              aria-label={prefs.sound ? "Mute sound" : "Enable sound"}
              onClick={() => setPrefs({ ...prefs, sound: !prefs.sound })}
            >
              {prefs.sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button
              className="tool"
              aria-label="Settings"
              onClick={() => show("Settings")}
            >
              <Settings />
            </button>
          </div>
        </div>
      </header>
      {storageError && (
        <p role="alert" className="text-center">
          Browser storage unavailable. Progress may be temporary.
        </p>
      )}
      <main>
        <div className="playArea">
          <Board
            key={p.id + "-" + index + "-" + wrong}
            game={game}
            flip={black !== invert}
            disabled={!ready || phase !== "play"}
            hint={hint}
            bad={missed ? wrong.slice(2, 4) : ""}
            coords={prefs.coords}
            play={play}
          />
          <div className="tools flex items-center">
            <PuzzleIcon size={19} />
            <strong>Puzzle #{p.id}</strong>
            <span className="rating flex items-center gap-1.5">
              <Activity size={16} />
              {p.rating}
            </span>
            <div className="grow" />
            <button
              aria-label="Flip board"
              title="Flip board"
              className="tool"
              onClick={() => flip(!invert)}
            >
              <ArrowRightLeft size={20} className="rotate-90" />
            </button>
            <button
              aria-label={focus ? "Exit focus mode" : "Focus mode"}
              title="Focus mode"
              className="tool"
              onClick={() => expand(!focus)}
            >
              {focus ? <Minimize size={19} /> : <Maximize size={19} />}
            </button>
          </div>
        </div>
        <aside>
          <div className="banner">
            <span className="levelBadge">
              {1 + Math.floor(profile.xp / 100)}
            </span>
            Puzzles
          </div>
          <Journey
            key={profile.solved}
            solved={profile.solved}
            begin={() => start(true)}
          />
          <section className="coach" ref={panel} aria-live="polite">
            <img src="/map/coach.svg" alt="" />
            <div className="bubble">
              <h2>{title}</h2>
              <p>{subtitle}</p>
            </div>
          </section>
          <div className="footer">
            <div className="experience">
              <b>{profile.xp.toLocaleString("en-US")} XP</b>
              <div className="track">
                <div style={{ width: (profile.xp % 100) + "%" }} />
              </div>
              <span className="levelBadge">
                {2 + Math.floor(profile.xp / 100)}
              </span>
            </div>
            <div className="coachActions">
              {!started && !focus ? (
                <>
                  <button
                    className="listButton"
                    aria-label="View journey"
                    onClick={() => show("Map")}
                  >
                    <List />
                  </button>
                  <button
                    className="primary"
                    disabled={!ready}
                    onClick={() => start(true)}
                  >
                    Solve Puzzles
                  </button>
                </>
              ) : done ? (
                <>
                  <button className="primary" onClick={next}>
                    Next puzzle <ArrowRight />
                  </button>
                  <button className="secondary" onClick={() => show("Review")}>
                    <History />
                    Review
                  </button>
                </>
              ) : missed ? (
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() => {
                    setPhase("play");
                    setWrong("");
                  }}
                >
                  Try again
                  <ArrowRight />
                </button>
              ) : (
                <>
                  <button
                    disabled={!ready || busy || hint.length === 4}
                    className="primary"
                    onClick={giveHint}
                  >
                    <Lightbulb />
                    {hint ? "Show move" : "Hint"}
                  </button>
                  <button
                    disabled={!ready || busy}
                    className="secondary"
                    onClick={() => show("Skip puzzle")}
                  >
                    <SkipForward />
                    Skip
                  </button>
                </>
              )}
            </div>
          </div>
        </aside>
        <div className="mobileScores panel">
          <Scores s={profile} />
          <Level s={profile} />
        </div>
      </main>
      {modal && (
        <Dialog key={modal} label={modal} close={() => show("")}>
          {modal === "Stats" && <Stats s={profile} />}
          {modal === "Map" && (
            <>
              <h2>
                <MapIcon />
                Journey map
              </h2>
              <Journey solved={profile.solved} large />
            </>
          )}
          {modal === "Settings" && (
            <>
              <h2>
                <Settings />
                Settings
              </h2>
              <label>
                Board theme
                <select
                  value={prefs.theme}
                  onChange={(e) =>
                    setPrefs({ ...prefs, theme: e.target.value })
                  }
                >
                  {["Forest", "Ocean", "Walnut"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Coordinates
                <input
                  type="checkbox"
                  checked={prefs.coords}
                  onChange={() => setPrefs({ ...prefs, coords: !prefs.coords })}
                />
              </label>
              <label>
                Sound effects
                <input
                  type="checkbox"
                  checked={prefs.sound}
                  onChange={() => setPrefs({ ...prefs, sound: !prefs.sound })}
                />
              </label>
              <p className="muted">
                Progress saves on this device. Using a hint ends your streak and
                reduces your Elo. Assisted solves still earn 25 points and 10
                XP.
              </p>
              <p className="credits">
                <a href="https://database.lichess.org/#puzzles">
                  Lichess puzzles · CC0
                </a>{" "}
                ·{" "}
                <a href="https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918">
                  Stockfish 18 source
                </a>{" "}
                · <a href="/engine/Copying.txt">GPLv3</a>
              </p>
            </>
          )}
          {modal === "Skip puzzle" && (
            <>
              <h2>
                <SkipForward />
                Skip puzzle?
              </h2>
              <p className="muted">
                See the solution and move on. Skipping costs Elo, ends your
                streak and earns no rewards.
              </p>
              <div className="coachActions">
                <button className="primary" onClick={() => show("")}>
                  Keep playing
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    start(true);
                    setProfile(finish(profile, p, true));
                    setPhase("skipped");
                    setHint("");
                    show("");
                  }}
                >
                  Skip puzzle
                </button>
              </div>
            </>
          )}
          {modal === "Review" && <Review puzzle={p} black={black} />}
        </Dialog>
      )}
    </div>
  );
}
function Review({
  puzzle,
  black,
}: {
  puzzle: ReturnType<typeof match>;
  black: boolean;
}) {
  const [step, set] = useState(1);
  return (
    <>
      <h2>
        <Eye />
        Solution
      </h2>
      <Board
        coords
        game={position(puzzle, step)}
        flip={black}
        disabled
        hint=""
        bad=""
        play={() => {}}
      />
      <p className="my-4 text-center">{solution(puzzle)}</p>
      <div className="flex justify-between">
        <button
          className="secondary px-4"
          disabled={step === 1}
          onClick={() => set(step - 1)}
        >
          Back
        </button>
        <button
          className="primary px-4"
          disabled={step === puzzle.moves.length}
          onClick={() => set(step + 1)}
        >
          Next move
          <ChevronRight />
        </button>
      </div>
    </>
  );
}
