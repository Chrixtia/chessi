<h1 align="center">
  <img src="./assets/chessi-banner.svg" alt="Chessi" width="100%" />
</h1>

<p align="center">
  <a href="https://chessi-mu.vercel.app/"><img src="https://img.shields.io/badge/Play-Chessi-b8ed78?labelColor=122d27" alt="Play Chessi" /></a>
  <a href="#placement"><img src="https://img.shields.io/badge/Lichess-1%2C000_puzzles-b8ed78?labelColor=122d27" alt="1,000 Lichess puzzles" /></a>
  <a href="#credits"><img src="https://img.shields.io/badge/Stockfish-18-b8ed78?labelColor=122d27" alt="Stockfish 18" /></a>
</p>

<p align="center">
  <strong>Find the best move. Take your pawn across 15 worlds.</strong><br />
  Five puzzles estimate your starting Elo. Train offline with Stockfish and keep your progress on this device.
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick&nbsp;start</strong></a> ·
  <a href="#showcase">Showcase</a> ·
  <a href="#placement">Placement</a> ·
  <a href="#progress">Progress</a> ·
  <a href="#offline-play">Offline&nbsp;play</a> ·
  <a href="#local-development">Development</a> ·
  <a href="#credits">Credits</a>
</p>

## Quick start

1. [Open Chessi](https://chessi-mu.vercel.app/) and choose **Start**. You can play without an account.
2. Watch the opponent's move, then tap or drag a piece to play your reply. Follow the line to the end or find another immediate checkmate.
3. Choose **Next puzzle** to keep playing or **Retry** to practice the same position without changing your score.

<details>
<summary><strong>Stuck on a move?</strong></summary>

The first **Hint** describes the tactic. The second shows the move and unlocks **Pass**. A wrong move or the first hint ends the rated attempt. You can still finish the line for practice. After a miss, Stockfish checks your move locally at depth 12.

On desktop, right-drag to draw an arrow or right-click to mark a square. Hold Shift for green, Ctrl for red or Alt for blue. Repeat a mark to erase it or left-click to clear the board.

Select the knight in the header to pause and return home. **Continue** restores your position, clock, orientation and hints, even after a reload.

</details>

## Showcase

| Find the tactic | Explore Pinecrest |
| :---: | :---: |
| [![White to move in a placement puzzle, with the queen selected on f3](./assets/placement.jpg)](./assets/placement.jpg) | [![A green pawn at the first square of the Pinecrest map](./assets/map.jpg)](./assets/map.jpg) |

## Placement

Your first **five rated puzzles** establish your puzzle Elo. Chessi starts near 1,000 and chooses each new position near your latest estimate. The ≈ symbol marks a provisional rating.

A mistake immediately recalculates the estimate using every placement result and the difficulty of each puzzle. For example, missing a 989-rated first puzzle takes the estimate from 1,000 to 693. The next puzzle targets that lower rating. Further mistakes, hints or a pass on the same position count only once.

After puzzle five, **Statistics** shows your starting Elo and up to 30 recent ratings. This rating measures performance on Chessi puzzles. It has no direct conversion to a FIDE rating.

<details>
<summary><strong>How Chessi selects puzzles and calculates Elo</strong></summary>

During placement, Chessi samples unseen puzzles within 25 points of the nearest available match's distance from your estimate. A saved seed keeps the draw stable across reloads. After placement, Chessi takes the closest unseen puzzle and cycles through the entire pack before repeating.

For each possible rating `R` from 100 to 3,000 in steps of 25, Chessi starts with a normal prior centered at 1,000 with a standard deviation of 550. For each puzzle rated `P`, the expected score is `E = 1 / (1 + 10^((P − R) / 400))`. A clean solve multiplies the weight by `E`, a miss by `1 − E`. The rounded weighted mean gives the new estimate.

After placement, each rated puzzle changes Elo by 2–7 points, subject to a floor of 100. An even match is worth five points either way.

```text
win   = +(2 + round(5 × (1 − E)))
loss  = −(2 + round(5 × E))
```

Existing players keep their completed placement and rating history. If a previous version saved an unfinished placement, Chessi recalculates it from the recorded results.

</details>

## Progress

| Feature | How it works |
| --- | --- |
| Journey | Clean solves earn XP. Every four squares grant a level. Swipe or use the mouse wheel to explore, then select the crosshair to find your pawn. |
| Worlds | Each world has 20 squares. The cost per square rises from 25 XP in Pinecrest to 95 XP in Crown Citadel. The scenery repeats at level 76. |
| Shop | All 11 board colors are free. Spend gems on map pawns or matching boards and pieces. Preview Alpine, Jade and Regal in 3D before buying. |
| Statistics | Track clean solves, best streak, Stockfish checks and recent results. Drag across the Elo chart or use the arrow keys to inspect a rating. |
| Settings | Control sounds and motion, change your board color, check offline availability or find the creator's social profiles. |

<details>
<summary><strong>Rewards, timing and visual effects</strong></summary>

Only clean solves earn XP and 3–5 gems. Each player move adds 15 seconds to the target time. Automatic replies and analysis pause the clock. Beyond the target, the speed factor drops to `sqrt(target / elapsed)` with a minimum of 0.6. Speed affects rewards only.

Chessi multiplies the speed factor by the difficulty factor `1.5 − E` rounded to the nearest 0.05. The multiplier applies to 25 XP and to four gems plus 0.1 per previous consecutive solve, up to one bonus gem. Chessi rounds each reward separately.

The flame changes color at streaks of 3, 5, 10 and 20. New Year decorations appear from December 30 through January 7 in local time. **Settings → Animations → Reduced** keeps the decorations still and skips board and map transitions.

</details>

## Offline play

Open the production site once over HTTPS or localhost. Wait for **Settings → Ready for offline play** before disconnecting. You can then reopen Chessi in the same browser or launch it from a supported home screen. The puzzle pack, fonts, artwork, maps and Stockfish run locally. External links require a connection.

**Clearing site data removes both progress and the offline copy.** The browser saves your profile and preferences under `chessi.v1` and `chessi.v1.settings`.

## Local development

Use Node.js 24 and npm from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Development mode disables the service worker. For a production build, stop the development server and run `npm run build`, then `npm start`.

<details>
<summary><strong>Run tests and capture desktop and mobile screenshots</strong></summary>

Free port 3000 before running the full verification suite.

```sh
npx playwright install chromium
npm run verify
```

Verification checks types, replays the puzzle lines, tests scoring, builds the static export and runs Playwright. Set `CHROMIUM_PATH=/usr/bin/chromium` to use an installed browser. Set `SNAPSHOTS=./test-results/screens` for desktop and mobile captures. To benchmark map scrolling, serve the production build and run `node scripts/bench-map.mjs 3000`.

</details>

<details>
<summary><strong>Source layout and deployment</strong></summary>

- [Game logic](./lib/game.ts) handles matching, scoring, rating history and positions. [Engine](./lib/engine.ts) manages the UCI worker. [Components](./components/) provide the board, profile, map and dialogs. [Page](./app/page.tsx) coordinates the session.
- Import the project into Vercel as a Next.js app with default install and output detection. Leave npm lifecycle scripts enabled. Installation copies Stockfish and its license. The build exports to `out/` and generates `out/sw.js` with a content-based cache version.
- Close older tabs after an update to let the new worker activate. The worker caches the complete bundle before retiring the previous version.

</details>

<details>
<summary><strong>Rebuild the puzzles and Blender assets</strong></summary>

Download the five Lua files from the [pinned puzzle mirror](https://github.com/beater-studios/ink_knight.koplugin/tree/817e8722e7401251907c0086efcdf68da1813831/ink_knight/data/puzzles) into one directory. Run `node scripts/import.mjs /path/to/directory` to sample 200 puzzles per difficulty and validate the moves with chess.js.

Use Blender 4.3 and ImageMagick 6 on Linux for the artwork. Substitute `jade` or `regal` for `alpine` to rebuild a different set.

```sh
sh art/render.sh
blender -b --python-exit-code 1 -P art/boards.py
SET=alpine SAVE=1 blender -b --python-exit-code 1 -P art/collections3d.py
blender -b --python-exit-code 1 -P art/pieces.py
```

[Landmarks](./art/landmarks.py) provides 25 props for the map. [Studio](./art/studio.py) builds the app icons and firework mask. Three.js loads collectible boards on demand, with rendered images as a fallback when WebGL is unavailable.

</details>

## Credits

Original code is available under the [MIT license](./LICENSE). Third-party work retains its own licenses.

- [Lichess puzzles](https://database.lichess.org/#puzzles) are CC0, sourced through the Ink Knight offline mirror.
- [Stockfish.js 18 lite, source and build instructions](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) by Nathan Rugg and contributors. The app ships the unmodified single-threaded build from stockfish 18.0.8 under GPLv3.
- [Merida](./public/merida/NOTICE.txt) by Armando Hernandez Marroquin is distributed under [GPLv2 or later](./public/merida/COPYING.txt). Nunito and DM Sans use the [SIL Open Font License](./public/fonts-license.txt).
- [UI Skills](https://github.com/ibelick/skills) use the [MIT license](./.agents/skills/LICENSE). [Frontend Design](./.agents/skills/frontend-design/SKILL.md) uses [Apache 2.0](./.agents/skills/frontend-design/LICENSE.txt). Revisions are pinned in [skills-lock.json](./skills-lock.json).

---

<p align="center">
  <a href="https://www.instagram.com/chrixtia_/">Instagram @chrixtia_</a> ·
  <a href="https://x.com/Chrixtia_">X @Chrixtia_</a> ·
  <a href="https://www.facebook.com/profile.php?id=100023033084765">Facebook</a>
</p>

<p align="center">
  <a href="https://github.com/Chrixtia">Chrixtia</a> ·
  <a href="https://discord.com/users/1443584667235389623">Discord</a> ·
  <a href="mailto:christian.pangan.viente@gmail.com">Email</a> ·
  <a href="./LICENSE">MIT license</a> ·
  <a href="#quick-start">Back to quick start ↑</a>
</p>
