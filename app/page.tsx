"use client";
import { useEffect, useState, useMemo, useRef } from "react";
import { defaultMotion, reducedMotion, watchMotion } from "../lib/motion";
import { useOfflineStatus } from "../lib/offline";
import { flushSync } from "react-dom";
import { gsap } from "gsap";
import {
  Settings,
  ArrowRightLeft,
  ArrowUpRight,
  Lightbulb,
  SkipForward,
  Play,
  RotateCcw,
  X,
  LoaderCircle,
  ChevronRight,
  Trophy,
  Gem,
  Swords,
  Timer as TimerIcon,
} from "lucide-react";
import { LoadingScreen, useLoadingScreen } from "../components/LoadingScreen";
import { useNewYear, Fireworks, NewYearBadge } from "../components/NewYear";
import { MapLink } from "../components/MapLink";
import { WorldBanner } from "../components/WorldBanner";
import { Board } from "../components/Board";
import { StreakFlame } from "../components/Streak";
import Piece from "../components/Piece";
import { EloChange, RatingProgress } from "../components/ScoreChange";
import { Journey } from "../components/Journey";
import { lapXP, maxLevel, progress, worlds } from "../lib/trail";
import { Stats, Level } from "../components/Profile";
import { Dialog } from "../components/Dialog";
import {
  initial,
  placementEnd,
  placementSize,
  retry,
  loadProfile,
  match,
  draw,
  position,
  finish,
  canPass,
  passPuzzle,
  assist,
  clock,
  elapsedMs,
  type Profile,
} from "../lib/game";
import { sound, soundForControl, setSoundEnabled } from "../lib/sound";
import { loadPack, restorePuzzle } from "../lib/catalog";
import { judge } from "../lib/engine";
import { Chess } from "chess.js";
import { Shop } from "../components/Shop";
import {
  purchase,
  boards,
  isBoard,
  isSet,
  pawnStyle,
  pieceSets,
  type Style,
} from "../lib/shop";
const homePosition = new Chess();

function Timer({ profile }: { profile: Profile }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (profile.attempt?.since === undefined) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [profile.attempt?.since]);
  const seconds = Math.floor(elapsedMs(profile, now) / 1000);
  return (
    <time aria-label="Solving time">
      <TimerIcon size={16} aria-hidden />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </time>
  );
}

const defaults = {
  motion: defaultMotion,
  sound: true,
  coords: true,
  theme: "Forest",
};
type Modal = "" | "Shop" | "Stats" | "Settings";
type Phase =
  | "start"
  | "deal"
  | "setup"
  | "opening"
  | "resuming"
  | "map"
  | "play"
  | "reply"
  | "responding"
  | "finishing"
  | "thinking"
  | "mistake"
  | "ended";

function showMove(move: string) {
  const promotion = { q: "queen", b: "bishop", r: "rook", n: "knight" }[
    move[4]
  ];
  return (
    `Move ${move.slice(0, 2)} → ${move.slice(2, 4)}` +
    (promotion ? `, promote to ${promotion}` : "")
  );
}

const key = "chessi.v1";
function animateScreen() {
  const screen = document.querySelector("main");
  if (!screen || reducedMotion()) return;
  gsap.fromTo(
    screen,
    { opacity: 0, scale: screen.classList.contains("mapPage") ? 1.12 : 0.86 },
    {
      opacity: 1,
      scale: 1,
      duration: 0.38,
      ease: "power2.out",
      clearProps: "opacity,transform",
      overwrite: "auto",
    },
  );
}

function transition(change: () => void) {
  if (reducedMotion()) return change();
  // A blocked snapshot can throw immediately or reject ready before the
  // browser invokes its update callback. Apply the change exactly once.
  let committed = false;
  function commit() {
    if (committed) return;
    committed = true;
    flushSync(change);
  }
  function fallback() {
    commit();
    animateScreen();
  }
  if (!document.startViewTransition) return fallback();
  try {
    document.startViewTransition(commit).ready.catch(fallback);
  } catch (error) {
    if (committed) throw error;
    fallback();
  }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export default function Home() {
  const year = useNewYear();
  const [profile, setProfile] = useState(initial);
  const [p, setPuzzle] = useState(() => match(initial));
  const upcoming = useRef(p);
  const [prefs, setPrefs] = useState(defaults);
  const [modal, show] = useState<Modal>("");
  const [phase, setPhase] = useState<Phase>("start");
  const [index, setIndex] = useState(1);
  const [wrong, setWrong] = useState("");
  const [feedback, setFeedback] = useState("");
  const hint = phase === "play" ? profile.attempt?.hint : undefined;
  const session = useRef(0);
  const [practiceEnd, setPracticeEnd] = useState(false);
  const [invert, flip] = useState(false);

  const [packError, setPackError] = useState(false);
  const [storageError, warn] = useState(false);

  const [ready, setReady] = useState(false);
  const loading = useLoadingScreen(ready);
  const offline = useOfflineStatus(loading);
  const panel = useRef<HTMLDivElement>(null);
  const start = phase === "start";
  const setup = phase === "deal" || phase === "setup" || phase === "opening";
  const game = useMemo(() => {
    if (start) return homePosition;
    const g = position(p, index);
    if (wrong) g.move(wrong);
    return g;
  }, [index, p, wrong, start]);
  const black = p.fen.split(" ")[1] === "w";
  const ended = phase === "ended",
    analyzing = phase === "thinking";
  const finishing = phase === "finishing";
  const replying = phase === "reply" || phase === "responding";
  const busy =
    setup || phase === "resuming" || analyzing || replying || finishing;
  const result = profile.history.at(-1);
  const practice = profile.attempt?.practice || practiceEnd;
  const played = profile.history.length;
  const anchor = placementEnd(profile);
  const placing = !anchor;
  const failed =
    profile.assisted ||
    ((finishing || ended) && !practice && result?.outcome === "failed");
  const missed = phase === "mistake" || phase === "thinking";
  useEffect(() => {
    // A busy renderer can miss a whole 210 ms slide between frames. Limit
    // how far the animation clock advances without changing normal playback.
    gsap.ticker.lagSmoothing(100, 100);
    let cancelled = false;
    async function restore() {
      try {
        const raw = localStorage.getItem(key);
        // Saved rated attempts may reference the expansion. Never overwrite
        // them with a fresh profile if the download fails.
        const saved = raw && JSON.parse(raw);
        if (Array.isArray(saved?.history) && placementEnd(saved)) {
          try {
            await loadPack();
            if (saved.attempt) await restorePuzzle(saved.attempt.id);
          } catch {
            if (!cancelled) setPackError(true);
            return;
          }
        }
        if (cancelled) return;
        const s = loadProfile(raw);
        const puzzle = await draw(s).catch(() => undefined);
        if (!puzzle) {
          if (!cancelled) setPackError(true);
          return;
        }
        if (cancelled) return;
        setProfile(s);
        setPuzzle(puzzle);
        const options = JSON.parse(
          localStorage.getItem(key + ".settings") || "{}",
        );
        setPrefs({ ...defaults, ...options });
        setSoundEnabled(options?.sound ?? defaults.sound);
      } catch {
        setSoundEnabled(defaults.sound);
        warn(true);
      }
      setReady(true);
    }
    void restore();
    return () => {
      cancelled = true;
      setSoundEnabled(false);
    };
  }, []);
  useEffect(() => {
    if (ready && played > 0) void loadPack().catch(() => setPackError(true));
  }, [ready, played]);
  useEffect(() => {
    if (ready) return watchMotion(prefs.motion);
  }, [ready, prefs.motion]);
  useEffect(() => {
    if (!ready) return;
    try {
      const saved =
        profile.attempt?.since === undefined
          ? profile
          : clock(profile, p, false, Date.now());
      localStorage.setItem(key, JSON.stringify(saved));
      localStorage.setItem(key + ".settings", JSON.stringify(prefs));
    } catch {
      warn(true);
    }
  }, [profile, prefs, ready, p]);
  useEffect(() => {
    if (phase !== "play" || profile.assisted) return;
    function syncClock(event: Event) {
      const running = event.type !== "pagehide" && !document.hidden;
      const now = Date.now();
      // Commit the save before the browser can freeze or discard the page.
      flushSync(() =>
        setProfile((s) => {
          if (!s.attempt || (s.attempt.since !== undefined) === running)
            return s;
          return clock(s, p, running, now);
        }),
      );
    }
    document.addEventListener("visibilitychange", syncClock);
    window.addEventListener("pagehide", syncClock);
    window.addEventListener("pageshow", syncClock);
    return () => {
      document.removeEventListener("visibilitychange", syncClock);
      window.removeEventListener("pagehide", syncClock);
      window.removeEventListener("pageshow", syncClock);
    };
  }, [phase, profile.assisted, p]);
  useEffect(() => {
    if (panel.current && !reducedMotion()) {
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
  // Fetch the next rating range while the results map is open.
  useEffect(() => {
    if (ended && placementEnd(profile))
      void draw(profile).catch(() => setPackError(true));
  }, [ended, profile]);
  const map = ended || phase === "map";
  const location = progress(profile.xp);
  const gain = ended && !practice ? (result?.xp ?? 0) : 0;
  const unlocked = location.world !== progress(profile.xp - gain).world;
  function resetBoard(
    player: Profile,
    destination: "start" | "deal" | "setup",
  ) {
    if (innerWidth <= 800)
      window.scrollTo({
        top: 0,
        behavior: reducedMotion() ? "instant" : "smooth",
      });
    setPracticeEnd(false);
    setProfile(player);
    // Returning from results mounts the final position and orientation first.
    if (destination === "deal") {
      setPhase("deal");
      return;
    }
    if (destination === "start" && ended) setPuzzle(upcoming.current);
    const resume = destination === "setup" && player.attempt;
    setIndex(resume ? (resume.turn ?? 1) : 0);
    setPhase(resume ? "resuming" : destination);
    setWrong("");
    flip(!!resume && !!resume.flipped);
  }
  async function leaveMap(destination: "start" | "deal", replay = false) {
    const token = ++session.current;
    let candidate = p;
    if (ended && !replay) {
      try {
        candidate = await draw(profile);
        setPackError(false);
      } catch {
        setPackError(true);
        try {
          candidate = match(profile);
        } catch {
          // Do not repeat an exhausted starter pool during an outage.
          setReady(false);
          return;
        }
      }
    }
    if (token !== session.current) return;
    upcoming.current = candidate;
    transition(() =>
      resetBoard(replay ? retry(profile, p) : profile, destination),
    );
  }
  function goHome(event: React.MouseEvent<HTMLButtonElement>) {
    if (!reducedMotion()) {
      gsap.to(event.currentTarget, {
        y: -4,
        rotation: -5,
        scale: 1.08,
        duration: 0.18,
        repeat: 1,
        yoyo: true,
        clearProps: "transform",
        overwrite: "auto",
      });
    }
    if (start || finishing) return;
    // A delayed engine verdict or reply must not reclaim a paused game.
    session.current++;
    const paused = clock(profile, p, false, Date.now());
    resetBoard(paused, "start");
  }
  async function play(uci: string) {
    if (phase !== "play") return;

    const active = session.current;
    const paused = clock(profile, p, false, Date.now());
    const test = position(p, index);
    const move = test.move(uci);
    if (uci !== p.moves[index] && !test.isCheckmate()) {
      sound("mistake");
      setWrong(uci);
      setPhase("thinking");
      // Record the miss even if the tab closes while Stockfish is loading.
      const failedProfile = assist(paused, p);
      setProfile(failedProfile);
      try {
        const verdict = await judge(game.fen(), uci, p.moves[index]);
        if (session.current !== active) return;
        setFeedback(verdict.text);
        if (!practice)
          setProfile({
            ...failedProfile,
            engineChecks: (profile.engineChecks ?? 0) + 1,
            closeMoves: (profile.closeMoves ?? 0) + Number(verdict.close),
            evaluation: verdict.evaluation,
          });
      } catch {
        if (session.current !== active) return;
        setFeedback("Analysis unavailable. Retry or ask for a hint.");
      }
      sound("verdict");
      setPhase("mistake");
      return;
    }
    sound(move.promotion ? "promote" : move.captured ? "capture" : "move");
    if (index === p.moves.length - 1 || test.isCheckmate()) {
      if (uci === p.moves[index]) setIndex(index + 1);
      else setWrong(uci);
      setPracticeEnd(!!practice);
      setProfile(finish(paused, p));
      setPhase("finishing");
    } else {
      // Save the position after the forced reply before animating either move.
      setProfile({
        ...paused,
        attempt: { ...paused.attempt!, turn: index + 2, hint: undefined },
      });
      setPhase("reply");
      setIndex(index + 1);
      await wait(480);
      if (session.current !== active) return;
      setIndex(index + 2);
      setPhase("responding");
      sound("reply");
    }
  }
  function landed() {
    if (finishing) sound(failed ? "pass" : "solve");
    if (phase === "deal") {
      setPuzzle(upcoming.current);
      setIndex(0);
      setWrong("");
      flip(false);
      setPhase("setup");
    }
    if (phase === "setup") {
      setIndex(1);
      setPhase("opening");
      sound("reply");
    }
    if (phase === "responding" || phase === "opening" || phase === "resuming") {
      const now = Date.now();
      setProfile((s) => clock(s, p, !document.hidden, now));
      setPhase("play");
    }
    if (finishing) transition(() => setPhase("ended"));
  }
  function pass() {
    if (phase !== "play" && phase !== "mistake") return;
    const updated = passPuzzle(profile, p, Date.now());
    if (updated === profile) return;
    transition(() => {
      setPracticeEnd(!!practice);
      setProfile(updated);
      setPhase("ended");
    });
  }
  // Preview the exact state the button will apply. Only the first hint costs Elo.
  const hinted = phase === "play" ? assist(profile, p, true) : undefined;
  const firstHint = hinted && !practice && !failed;
  function hintDescription() {
    if (hint === "move") return "The move is already shown.";
    if (!hinted) return "Wait for your turn.";
    if (practice) return "Unrated practice.";
    if (failed) return "No further rating loss.";
    if (placing)
      return `Counts as a loss. Your estimate will drop by ${Math.abs(hinted.penalty)} Elo.`;
    return hinted.penalty
      ? `Fails the puzzle and costs ${Math.abs(hinted.penalty)} Elo.`
      : "Fails the puzzle. Elo stays at the minimum.";
  }
  function giveHint(event: React.MouseEvent<HTMLButtonElement>) {
    if (!hinted) return;
    setProfile(practice ? hinted : clock(hinted, p, false, Date.now()));
    if (!reducedMotion()) {
      gsap.fromTo(
        event.currentTarget,
        { scale: 0.96, backgroundColor: "#ff655f", color: "#381416" },
        {
          keyframes: [
            { scale: 1.025, backgroundColor: "#ff9787", duration: 0.2 },
            { scale: 1, duration: 0.28 },
          ],
          clearProps: "transform,backgroundColor,color",
          overwrite: true,
        },
      );
    }
  }
  function choose(item: Style) {
    if (item === "Pine") return setProfile({ ...profile, pawn: undefined });
    if (item === "Merida") return setProfile({ ...profile, pieces: undefined });
    if (isBoard(item)) return setPrefs({ ...prefs, theme: item });
    const updated = purchase(profile, item);
    if (!updated.owned?.includes(item)) return;
    if (isSet(item)) {
      setProfile({ ...updated, pieces: item });
      setPrefs({ ...prefs, theme: pieceSets[item].color });
    } else setProfile({ ...updated, pawn: item });
  }
  const skin = boards[prefs.theme as keyof typeof boards];
  const pawn = pawnStyle(profile.pawn);
  const turn = black ? "Black" : "White";
  function feedbackText(): [string, string] {
    if (start && profile.attempt)
      return [
        "Puzzle paused",
        practice
          ? "Resume your unrated retry."
          : "Continue where you left off.",
      ];
    if (phase === "resuming") return ["Resuming…", "Restoring your position."];
    if (start) {
      return [
        year
          ? "Happy New Year!"
          : placing
            ? "Placement puzzle"
            : "Puzzle training",
        placing
          ? `Puzzle ${played + 1} of ${placementSize} to estimate your Elo.`
          : "Find the best moves to earn gems and XP.",
      ];
    }
    if (setup) return ["Setting up…", "Watch the opening move."];
    if (finishing) {
      if (failed) return ["Puzzle failed", "You completed the line."];
      return [game.isCheckmate() ? "Checkmate!" : "Solved!", "Well played!"];
    }
    if (analyzing)
      return ["Checking your move…", "Stockfish is analyzing locally."];
    if (missed) return ["Try again", feedback];
    if (replying) return ["Good move!", "Watch for the reply."];
    const title = turn + " to move";
    if (hint === "move") return ["Best move", showMove(p.moves[index])];
    if (hint === "idea")
      return [
        "Hint",
        "Move the highlighted piece on " + p.moves[index].slice(0, 2) + ".",
      ];
    return [
      title,
      index > 1 ? "Keep going. Find the next move." : "Find the best move.",
    ];
  }
  const moves = useMemo(() => game.history().slice(-4), [game]);
  const [title, subtitle] = feedbackText();
  const stepHint = hint ? p.moves[index].slice(0, hint === "move" ? 4 : 2) : "";
  const resultTitle = practice
    ? "Practice complete"
    : failed
      ? "Puzzle failed"
      : profile.xp >= lapXP && profile.xp - gain < lapXP
        ? "Level " + maxLevel + " reached!"
        : unlocked
          ? worlds[location.world][0] + " unlocked!"
          : "Puzzle solved!";
  if (packError && !ready)
    return (
      <main role="alert">
        Unable to load your puzzle pack. Your progress is saved.{" "}
        <button onClick={() => window.location.reload()}>Retry</button>
      </main>
    );
  const app = (
    <main
      inert={loading}
      aria-hidden={loading || undefined}
      data-year={year ?? undefined}
      onClickCapture={(e) => soundForControl(e.target)}
      className={map ? "mapPage" : "app " + prefs.theme}
      style={
        skin
          ? ({
              "--light": skin.light,
              "--dark": skin.dark,
            } as React.CSSProperties)
          : undefined
      }
    >
      {map ? (
        <Journey
          celebrate={!!year}
          pawnFilter={pawn.filter}
          pawnSrc={pawn.src}
          xp={profile.xp}
          gain={gain}
          streak={ended && !practice && !failed ? profile.streak : 0}
          title={resultTitle}
          result={ended && !practice ? result : undefined}
          ratingProgress={
            ended &&
            !practice &&
            result && (
              <RatingProgress
                anchor={anchor}
                played={played}
                rating={profile.rating}
                delta={result.delta}
              />
            )
          }
          home={() => leaveMap("start")}
          next={ended ? () => leaveMap("deal") : undefined}
          retry={ended ? () => leaveMap("deal", true) : undefined}
          stats={() => show("Stats")}
        />
      ) : (
        <>
          {year && start && <Fireworks map={false} />}
          <header className="identity">
            <h1>
              <button
                className="brand"
                aria-label="Chessi home"
                title={start ? "Home" : "Pause and return home"}
                onClick={goHome}
                data-sound="close"
              >
                <img src="/chessi-192.png" alt="" />
                Chessi
              </button>
            </h1>
            {year && <NewYearBadge year={year} />}
            <button
              data-sound="open"
              className="shopLink"
              disabled={!ready || busy}
              onClick={() => show("Shop")}
            >
              <Gem size={16} />
              Shop
            </button>
            <button
              className="tool"
              data-sound="open"
              aria-label="Settings"
              title="Settings"
              onClick={() => show("Settings")}
            >
              <Settings />
            </button>
          </header>
          <section className="player">
            <WorldBanner
              world={location.world}
              stage={location.stage}
              pawn={pawn}
            />
            <button
              data-sound="open"
              className="scoreButton"
              aria-label="Statistics"
              onClick={() => show("Stats")}
            >
              <span title="Puzzle Elo">
                <Trophy color="#ffcd54" fill="#e5a52d" />
                <span>
                  {placing
                    ? "≈" + profile.rating
                    : profile.rating.toLocaleString("en-US")}
                  <small>
                    {placing
                      ? `Placement ${played + 1}/${placementSize}`
                      : "Elo"}
                  </small>
                </span>
              </span>
              <span title="Gems">
                <Gem color="#81daff" fill="#358ad7" />
                <span>
                  {profile.points.toLocaleString("en-US")}
                  <small>Gems</small>
                </span>
              </span>
              <span title="Streak">
                <StreakFlame count={profile.streak} />
                <span>
                  {profile.streak}
                  <small>Streak</small>
                </span>
              </span>
              <ChevronRight size={19} />
            </button>
            <Level s={profile} />
          </section>
          <Board
            holding={phase === "deal"}
            launching={loading}
            resuming={phase === "resuming"}
            theme={prefs.theme}
            set={profile.pieces}
            finishing={finishing}
            landed={landed}
            game={game}
            flip={!start && black !== invert}
            disabled={!ready || phase !== "play"}
            hint={stepHint}
            bad={missed ? wrong.slice(2, 4) : ""}
            coords={prefs.coords}
            play={play}
          />
          <aside>
            <section className="console">
              {(!start || practice) && (
                <div className="training">
                  <span aria-live="polite" aria-atomic="true">
                    {practice ? (
                      "Unrated retry"
                    ) : profile.assisted ? (
                      <>
                        Failed <EloChange delta={profile.penalty} />
                      </>
                    ) : (
                      "#" + p.id + " · " + p.rating + " Elo"
                    )}
                  </span>
                  {!start && <Timer profile={profile} />}
                </div>
              )}

              <div
                className="feedback"
                data-home={start}
                ref={panel}
                data-hint={hint}
                aria-live="polite"
              >
                <span
                  className="turnDisc"
                  data-black={black && !start}
                  data-miss={missed}
                  data-hint={!!hint}
                  aria-hidden="true"
                >
                  {start ? (
                    <Swords />
                  ) : analyzing ? (
                    <LoaderCircle className="animate-spin" />
                  ) : missed ? (
                    <X />
                  ) : hint ? (
                    <Lightbulb key={hint} />
                  ) : (
                    <Piece
                      set={profile.pieces}
                      type="p"
                      color={black ? "b" : "w"}
                    />
                  )}
                </span>
                <div>
                  <h2>{title}</h2>
                  <p>{subtitle}</p>
                  {start && prefs.motion === "system" && (
                    <button
                      className="enableMotion"
                      data-sound="toggle"
                      onClick={() => setPrefs({ ...prefs, motion: "full" })}
                    >
                      <Play size={15} fill="currentColor" /> Enable animations
                    </button>
                  )}
                </div>
              </div>
            </section>
            <div className="controls">
              {start ? (
                <button
                  className="primary"
                  disabled={!ready}
                  data-sound="start"
                  onClick={() => resetBoard(profile, "setup")}
                >
                  <Play fill="currentColor" />{" "}
                  {profile.attempt ? "Continue" : "Start"}
                </button>
              ) : missed ? (
                <button
                  className="primary"
                  disabled={busy}
                  data-sound="retry"
                  onClick={() => {
                    setPhase("responding");
                    setWrong("");
                  }}
                >
                  <RotateCcw />
                  Retry
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={!ready || busy || hint === "move"}
                  data-sound={profile.attempt?.hints ? "reveal" : "hint"}
                  onClick={giveHint}
                  aria-label="Hint"
                  aria-describedby="hint-effect"
                >
                  <Lightbulb aria-hidden="true" />
                  Hint
                  {firstHint && (
                    <span className="hintCost">
                      {hinted.penalty
                        ? "−" + Math.abs(hinted.penalty) + " Elo"
                        : "Fails puzzle"}
                    </span>
                  )}
                  <span className="sr-only" id="hint-effect">
                    {hintDescription()}
                  </span>
                </button>
              )}
              {!start && canPass(profile, p) && (
                <button
                  className="tool pass"
                  data-sound="pass"
                  onClick={pass}
                  disabled={busy}
                  title="Move to another puzzle without gems or XP"
                >
                  <SkipForward /> Pass
                </button>
              )}
              {start ? (
                <MapLink
                  world={location.world}
                  stage={location.stage}
                  open={() => transition(() => setPhase("map"))}
                />
              ) : (
                <button
                  className="tool"
                  aria-label="Flip board"
                  title="Flip board"
                  disabled={busy}
                  data-sound="flip"
                  onClick={() => {
                    flip(!invert);
                    if (profile.attempt)
                      setProfile({
                        ...profile,
                        attempt: { ...profile.attempt, flipped: !invert },
                      });
                  }}
                >
                  <ArrowRightLeft className="rotate-90" />
                  <span>Flip</span>
                </button>
              )}
            </div>
            {!start && moves.length > 0 && (
              <div className="recentMoves">
                <span>Last {moves.length === 1 ? "move" : "moves"}</span>
                <ol>
                  {moves.map((move, i) => (
                    <li key={i}>{move}</li>
                  ))}
                </ol>
              </div>
            )}
            {packError && (
              <p role="alert">
                Using starter puzzles. Reload to retry the full pack.
              </p>
            )}
            {storageError && (
              <p role="alert">Storage unavailable. Results may be temporary.</p>
            )}
          </aside>
        </>
      )}
      {modal && (
        <Dialog key={modal} label={modal} close={() => show("")}>
          {modal === "Shop" && (
            <Shop s={profile} theme={prefs.theme} choose={choose} />
          )}
          {modal === "Stats" && (
            <>
              <Stats s={profile} />
              <p className="muted">
                Puzzle #{p.id} · {p.rating} Elo
              </p>
            </>
          )}

          {modal === "Settings" && (
            <>
              <h2>
                <Settings />
                Settings
              </h2>
              <label>
                Animations
                <select
                  value={prefs.motion}
                  onChange={(event) => {
                    sound("toggle");
                    setPrefs({ ...prefs, motion: event.target.value });
                  }}
                >
                  <option value="system">Use device setting</option>
                  <option value="full">Full</option>
                  <option value="reduced">Reduced</option>
                </select>
              </label>
              <label>
                Board color
                <select
                  value={prefs.theme}
                  onChange={(e) => {
                    sound("toggle");
                    setPrefs({ ...prefs, theme: e.target.value });
                  }}
                >
                  {Object.keys(boards).map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Coordinates
                <input
                  type="checkbox"
                  checked={prefs.coords}
                  onChange={() => {
                    sound("toggle");
                    setPrefs({ ...prefs, coords: !prefs.coords });
                  }}
                />
              </label>
              <label>
                Sound effects
                <input
                  type="checkbox"
                  checked={prefs.sound}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSoundEnabled(checked);
                    if (checked) sound("toggle");
                    setPrefs({ ...prefs, sound: checked });
                  }}
                />
              </label>
              <p className="muted">
                Your first {placementSize} rated puzzles set your Elo. A mistake
                or hint updates the estimate immediately. After placement, a win
                or loss changes Elo by 2–7, down to 100.
              </p>
              <p className="muted">
                The first hint highlights the piece. The second shows its move
                and unlocks Pass. Each puzzle counts once. Retry is unrated.
                Progress and purchases stay on this device.
              </p>
              <p className="muted">{offline}</p>
              <section aria-labelledby="creator">
                <h3 id="creator">Connect with Chrixtia</h3>
                <div className="socials">
                  {[
                    [
                      "Instagram",
                      "@chrixtia_",
                      "https://www.instagram.com/chrixtia_/",
                    ],
                    ["GitHub", "@chrixtia", "https://github.com/chrixtia"],
                    ["X", "@Chrixtia_", "https://x.com/Chrixtia_"],
                    [
                      "Facebook",
                      "chrixtian.v",
                      "https://www.facebook.com/chrixtian.v/",
                    ],
                  ].map(([name, handle, url]) => (
                    <a
                      key={name}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <b>{name}</b>
                      <ArrowUpRight size={16} aria-hidden="true" />
                      <span>{handle}</span>
                    </a>
                  ))}
                </div>
              </section>
              <p className="credits">
                <a href="https://database.lichess.org/#puzzles">
                  Lichess puzzles · CC0
                </a>{" "}
                ·{" "}
                <a href="https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918">
                  Stockfish source
                </a>{" "}
                · <a href="/engine/Copying.txt">GPLv3</a>
                <br />
                <a href="/merida/NOTICE.txt">
                  Merida by Armando Hernandez Marroquin
                </a>{" "}
                · <a href="/merida/COPYING.txt">GPLv2+</a>
              </p>
            </>
          )}
        </Dialog>
      )}
    </main>
  );
  return (
    <>
      {loading && <LoadingScreen year={year} />}
      {app}
    </>
  );
}
