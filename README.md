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

## UI development

The project includes three [UI Skills](https://github.com/ibelick/skills) under `.agents/skills`. Use `improve-ui` for read-only design reviews, `baseline-ui` for visual polish and `fixing-accessibility` for keyboard and screen reader support. The source revision is pinned in `skills-lock.json`. The skills are development resources and carry their own [MIT license](.agents/skills/LICENSE).

## Vercel

Import this GitHub repository as a Next.js project with the repository root as the project directory. Keep the default npm installation and Next.js output detection. The build runs `npm run build`. Next exports static files to `out/`. No environment variables, functions, storage integrations or cross-origin isolation headers are required. Leave lifecycle scripts enabled. The postinstall script copies the single-threaded Stockfish worker, WebAssembly and license into the static assets.

## How play works

Choose **Start** and watch the opening move. Click or drag to play the best continuation. Chessi plays the opponent’s replies. An immediate alternative checkmate also wins.

- The first wrong move or hint fails the puzzle immediately, resets the streak and charges one rating loss. You can keep practicing the line. Stockfish compares the move at depth 12 and gives feedback. A near miss, interrupted analysis or another mistake cannot change the result.
- The Hint button previews the first rating deduction. The first hint describes a tactic. The second shows the move, including promotion, and unlocks **Pass**. Passing finishes the failed attempt. Finishing the line after a failure also earns zero points, XP and solves.
- Choose **Retry** on the result screen to replay from the beginning. This practice run leaves placement, rating, streak, history and rewards unchanged. **Next puzzle** resumes rated play.
- The browser saves results and preferences under `chessi.v1` and `chessi.v1.settings` in localStorage. Reloading restarts the line while preserving the puzzle, clock, hint count, penalty and practice status. Clearing site data resets progress. All puzzle data ships to the browser, so this is self-scored training.

### Five-puzzle placement and rating

The first five rated results estimate local puzzle Elo. The first puzzle is a 989-rated mate in two. During placement, an unbroken winning streak targets puzzles 350 points above the provisional rating to test stronger players sooner. After a loss or after placement the target is the current estimate. Pick the closest unseen puzzle, cycling through all 1,000 before repeating. Existing history counts toward the five results.

[Lichess treats a puzzle attempt as a rated game](https://database.lichess.org/#puzzles). Chessi adapts [Mark Glickman's original Glicko update, step 2](https://www.glicko.net/glicko/glicko.pdf) to the offline pack. Each rated attempt is one period. The pack supplies fixed puzzle ratings without uncertainty, so opponent deviation is zero. With player rating `R`, puzzle rating `P`, player deviation `RD` and clean solve score `S` (1 for clean, 0 for failure), use

```text
q = ln(10) / 400
E = 1 / (1 + 10^((P − R) / 400))
V = 1 / (1 / RD² + q² × E × (1 − E))
change = q × V × (S − E)
next RD = max(75, sqrt(V))
```

Chessi starts at 1,000 with RD 350. The 75 floor keeps established updates near ±15 against equal puzzles. Older saves with history start at RD 75 and retain their rating subject to the floor. Changes round to whole points with minimum magnitude 1 and a rating floor of 100. There is no inactivity adjustment. Rating continues to adapt after placement. Rated results then show your previous and current Elo together whenever your rating changes. Five results give a rough estimate and can underestimate strong players. This score has no conversion to a FIDE rating.

### Rewards and progression

- Only clean solves earn points and XP. Start with 20 points plus one per previous consecutive clean solve (maximum bonus 10) and 25 XP. Multiply both by `1.5 − E` rounded to the nearest 0.05 and by the speed factor, then round to whole units. Points buy permanent board themes and map pawns. Purchases preserve rating, streak and XP.
- Only the player's turns count toward a 15-second target per move. Menus count during a turn. Automatic replies and analysis pause the clock. Speed is 1 through the target, then `sqrt(target / elapsed seconds)` with a floor of 0.6. Time affects rewards only.
- Each of the 15 worlds has 20 squares. Squares cost 25 XP in Pinecrest, increasing by 5 XP per world to 95 XP in Crown Citadel. Partial progress carries over. Every four squares grant one level. At level 76 (18,000 XP) the scenery repeats and accumulated rewards continue.
- Statistics show the clean solve rate across all rated attempts, best streak, Stockfish checks, moves within 150 centipawns of the line and recent results. Older assisted and skipped entries remain readable.

## Data and artwork

[Lichess puzzle database](https://database.lichess.org/#puzzles) (CC0), obtained via the [Ink Knight offline data mirror](https://github.com/beater-studios/ink_knight.koplugin/tree/817e8722e7401251907c0086efcdf68da1813831/ink_knight/data/puzzles). The public archive is preferable to daily puzzle endpoints for offline use, redistribution rights and stable IDs, ratings and solutions. The full archive is unnecessary for this initial static pack. To regenerate, download the five .lua data files at that revision into one directory, then run `node scripts/import.mjs /path/to/directory`. The importer parses data without executing Lua, samples 200 puzzles per difficulty and checks all moves with chess.js. IDs link to https://lichess.org/training/ followed by the puzzle ID.

The full-screen map opens after a solve, a pass or from the start screen. Swipe down or roll the mouse wheel up to advance. Swipe up or wheel down to return. The header arrows switch worlds and the crosshair finds your pawn. A single globe projection moves the checkerboard, scenery, stage buttons and pawn together. Neighboring biomes share the same globe. The sky blends as the border rolls through the path. When XP unlocks another world, the pawn jumps from its previous stage to the new one before the unlock message appears. Reduced motion shows the destination immediately.

Moves animate on the board. On checkmate the losing king tips over before the transition to the map. Other solves highlight the final square. Reduced motion skips these effects. The map transition uses the View Transition API when available.

The map models are built in Blender. Run `sh art/render.sh` with Blender 4.3 and ImageMagick 6 on Linux to rebuild the editable scene and WebP assets. Each world atlas stores the sky above three scenery sprites. The canvas draws those sprites at their projected positions. The intermediate PNGs and .blend are ignored. No AI-generated imagery is used.

## Modules and licensing

- The board, promotion picker and turn indicator use [Merida](https://github.com/lichess-org/lila/tree/afb84c4aa5a4133f671e19d6849b166e9284bd32/public/piece/merida) by Armando Hernandez Marroquin. The unmodified SVGs are in `public/merida/` under [GPLv2 or later](public/merida/COPYING.txt). See [source and attribution](public/merida/NOTICE.txt).

- `lib/game.ts` handles matching, scoring and chess positions. `lib/engine.ts` owns the isolated UCI worker. `components/` contains the board, profile, map and dialog. `app/page.tsx` orchestrates the session.
- The repository license covers original code. Third-party assets retain their licenses. [Stockfish.js 18 lite single-threaded](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) by Nathan Rugg and contributors is distributed unmodified from stockfish 18.0.8 under GPLv3. [Corresponding source and build instructions](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) and the license are linked from Settings. Fonts Nunito and DM Sans are distributed under the SIL Open Font License.
