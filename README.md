# Chessi

An account-free chess tactics app. The web manifest supports standalone launch from a compatible home screen. All positions, fonts, board art and Stockfish run from the static site. No backend, login, remote analysis or cloud database.

## Run and verify

Use Node 24 and npm. Run these commands at the repository root.

```sh
npm ci
npm run dev
```

For a production check, stop the development server and run:

```sh
npx playwright install chromium
npm run verify
```

With an installed browser use `CHROMIUM_PATH=/usr/bin/chromium npm run verify` instead. Set `SNAPSHOTS=./test-results/screens` for browser captures in separate desktop (1440 × 900) and mobile (390 × 844) folders. Verification checks types, replays all puzzle lines, tests scoring, builds the static export and exercises it in Chromium on port 3000. Use `npm start` after building to serve `out/`.

## Vercel

Import this GitHub repository as a Next.js project with the repository root as the project directory. Keep the default npm installation and Next.js output detection. The build runs `npm run build`. Next exports static files to `out/`. No environment variables, functions, storage integrations or cross-origin isolation headers are required. Leave lifecycle scripts enabled. The postinstall script copies the single-threaded Stockfish worker, WebAssembly and license into the static assets.

## How play works

- The start screen deals all 32 pieces. Press Start to move them into the puzzle position and watch the opening move. The same setup runs before every puzzle. Reduced motion skips the animations. Select or drag a piece, then play the best continuation. The first recorded move sets up the position. The player plays every other move thereafter. Immediate alternative checkmates also win. Wrong moves prompt a retry at the same position. The first hint names a tactic and the second highlights only the starting piece. The UI never displays a solution line or plays a move for the solver. Because all puzzles ship to the client, a developer inspecting the data files could still read the answers.
- The local puzzle rating starts at 1,000. The Elo expected score is `E = 1 / (1 + 10^((puzzle − player) / 400))`. A clean win earns `32 × (1 − E) × speed` Elo. Each wrong move immediately costs `32 × (E − credit)` Elo using the current rating. Round each change to a whole number, minimum 1 in magnitude. The first hint on a clean puzzle counts as a loss. Finishing an assisted puzzle records the total loss without charging again.
- Stockfish compares the attempted move to the published line at depth 12. Credit is 0.4 within 50 centipawns, 0.2 within 150, otherwise 0. The provisional full loss remains if analysis fails or the tab closes. This is a local training estimate.
- The timer starts after setup and runs during player turns, including time spent in menus during a turn. Automatic replies, retries and analysis are excluded. A running turn carries over on reload. The target is 15 seconds per solver move. Speed is 1 through the target, then `sqrt(target / elapsed seconds)` with a floor of 0.6.
- Clean solves start at 20 points plus 1 per previous consecutive clean solve (maximum bonus 10) and 25 XP. Assisted solves start at 5 points and 10 XP. Multiply both by speed and by `1.5 − E` from the start of the puzzle rounded to the nearest 0.05. Spend points in the Shop on permanent board themes and map pawn colors. Purchases leave rating, streak and XP unchanged.
- Each of the 15 worlds has 20 squares. Squares cost 25 XP in Pinecrest, increasing by 5 XP per world to 95 XP in Crown Citadel. Partial progress carries over. Every four squares grant one level. The maximum level is 76 at 18,000 XP. Saved XP determines your position under the new thresholds. After reaching the cap the scenery repeats while the puzzle pool, points, XP and rating continue. After two hints on a puzzle, Pass becomes available, including after retries and reloads. Passing records the attempt in history and moves to the next puzzle without adding a solve, points, XP or another Elo penalty.
- The next puzzle minimizes distance from the updated rating, excluding previously attempted puzzles until the 1,000-puzzle pool is exhausted. The first puzzle is a fixed introductory mate in two.
- Statistics include clean solve rate, best streak, successful Stockfish checks, moves within 150 centipawns of the puzzle line and the last engine comparison for each assisted puzzle when available. Engine counters start with the first check on this version.
- The browser stores results and preferences in localStorage under `chessi.v1` and `chessi.v1.settings`. Clearing site data resets them. They do not follow users across browsers, devices, deployment domains or private sessions. In-progress moves restart on reload, but the puzzle, elapsed time and penalties persist. This is self-scored practice, with no competitive verification or multiplayer.

## Data and artwork

[Lichess puzzle database](https://database.lichess.org/#puzzles) (CC0), obtained via the [Ink Knight offline data mirror](https://github.com/beater-studios/ink_knight.koplugin/tree/817e8722e7401251907c0086efcdf68da1813831/ink_knight/data/puzzles). The public archive is preferable to daily puzzle endpoints for offline use, redistribution rights and stable IDs, ratings and solutions. The full archive is unnecessary for this initial static pack. To regenerate, download the five .lua data files at that revision into one directory, then run `node scripts/import.mjs /path/to/directory`. The importer parses data without executing Lua, samples 200 puzzles per difficulty and checks all moves with chess.js. IDs link to https://lichess.org/training/ followed by the puzzle ID.

The full-screen map opens after a solve or from the start screen. Swipe down or roll the mouse wheel up to advance. Swipe up or wheel down to return. The header arrows switch worlds and the crosshair finds your pawn. A single globe projection moves the checkerboard, scenery, stage buttons and pawn together. Neighboring biomes share the same globe. The sky blends as the border rolls through the path. When XP unlocks another world, the pawn jumps from its previous stage to the new one before the unlock message appears. Reduced motion shows the destination immediately.

Moves animate on the board. On checkmate the losing king tips over before the transition to the map. Other solves highlight the final square. Reduced motion skips these effects. The map transition uses the View Transition API when available.

The map models are built in Blender. Run `sh art/render.sh` with Blender 4.3 and ImageMagick 6 on Linux to rebuild the editable scene and WebP assets. Each world atlas stores the sky above three scenery sprites. The canvas draws those sprites at their projected positions. The intermediate PNGs and .blend are ignored. No AI-generated imagery is used.

## Modules and licensing

- The board, promotion picker and turn indicator use [Merida](https://github.com/lichess-org/lila/tree/afb84c4aa5a4133f671e19d6849b166e9284bd32/public/piece/merida) by Armando Hernandez Marroquin. The unmodified SVGs are in `public/merida/` under [GPLv2 or later](public/merida/COPYING.txt). See [source and attribution](public/merida/NOTICE.txt).

- `lib/game.ts` handles matching, scoring and chess positions. `lib/engine.ts` owns the isolated UCI worker. `components/` contains the board, profile, map and dialog. `app/page.tsx` orchestrates the session.
- The repository license covers original code. Third-party assets retain their licenses. [Stockfish.js 18 lite single-threaded](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) by Nathan Rugg and contributors is distributed unmodified from stockfish 18.0.8 under GPLv3. [Corresponding source and build instructions](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) and the license are linked from Settings. Fonts Nunito and DM Sans are distributed under the SIL Open Font License.
