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

For a repeatable map scroll benchmark, serve the production build, then run `node scripts/bench-map.mjs 3000` with the same Chromium configuration. Compare frame times on an otherwise idle machine.

## Offline play

Open the production site once online using HTTPS or localhost. In **Settings**, wait for **Ready for offline play** before disconnecting. The browser caches the game, puzzle pack, maps, collectible sets, fonts and Stockfish, including its WebAssembly. Reloading or reopening on the same device works offline. External links still require a connection. Clearing site data removes local progress and the offline copy.

The npm postbuild step generates `out/sw.js` from the exported files. It versions the cache by content and installs the complete bundle before retiring a previous version. Close older tabs after an update to let the new worker activate. Development mode leaves service workers disabled.

## UI development

The project includes three [UI Skills](https://github.com/ibelick/skills) under `.agents/skills`. Use `improve-ui` for read-only design reviews, `baseline-ui` for visual polish and `fixing-accessibility` for keyboard and screen reader support. These three skills use the [MIT license](.agents/skills/LICENSE). Use Anthropic’s [Frontend Design](.agents/skills/frontend-design/SKILL.md) for layout and visual direction. It uses the [Apache 2.0 license](.agents/skills/frontend-design/LICENSE.txt). All four revisions are pinned in `skills-lock.json`.

## Vercel

Import this GitHub repository as a Next.js project with the repository root as the project directory. Keep the default npm installation and Next.js output detection. The build runs `npm run build`. Next exports static files to `out/`. No environment variables, functions, storage integrations or cross-origin isolation headers are required. Leave lifecycle scripts enabled. The postinstall script copies the single-threaded Stockfish worker, WebAssembly and license into the static assets.

## How play works

Choose **Start** and watch the opening move. Click or drag to play the best continuation. Chessi plays the opponent’s replies. An immediate alternative checkmate also wins.

- Each clean solve celebrates the streak. The flame changes from red to orange at 3, yellow at 5, white at 10 and blue at 20. Reduced motion keeps the color and count without the celebration or looping flame.
- The first wrong move or hint fails the puzzle immediately, resets the streak and charges one rating loss. You can keep practicing the line. Stockfish compares the move at depth 12 and gives feedback. A near miss, interrupted analysis or another mistake cannot change the result.
- The Hint button previews the first rating deduction. The first hint describes a tactic. The second shows the move, including promotion, and unlocks **Pass**. Passing finishes the failed attempt. Finishing the line after a failure also earns zero gems, XP and solves.
- Choose **Retry** on the result screen to replay from the beginning. This practice run leaves placement, rating, streak, history and rewards unchanged. **Next puzzle** restores the previous position and orientation, then moves the pieces directly into the next rated puzzle. Reduced motion skips the animation. The house button at the top left returns to the start screen with your result saved. The next puzzle clock starts only when you play.
- The browser saves results and preferences under `chessi.v1` and `chessi.v1.settings` in localStorage. Tap the horse or **Chessi** to pause the clock and return home. **Continue** restores the next playable position, board orientation, hints, penalty and practice status, even after a reload. Clearing site data resets progress. All puzzle data ships to the browser, so this is self-scored training.

### Board arrows and seasonal effects

Right-drag on the board to draw an orange arrow. Shift, Ctrl and Alt select green, red and blue. Right-click to mark a square. Repeat a mark to remove it or left-click to clear. Knight moves bend along the longer leg first. The second hint uses the same geometry, and a failed move has a red arrow.

The loading bar fills for 0.8 seconds while settings and artwork load. As the splash fades, the home controls appear in sequence while the pieces land. Opening Statistics counts up the scores, fills the level meter and draws the Elo graph. Reduced motion skips these transitions. A checkerboard remains playable even if the board artwork fails to load. Stockfish loads separately when analysis is needed.

New Year colors and fireworks run each year from December 30 through January 7 in the device's local time. The theme updates at midnight and when returning to the tab, without replacing equipped styles. Reduced motion keeps the decorations still.

### Board and piece sets

The player panel shows your current world, stage and equipped map pawn. On short screens, the illustration folds away to keep level progress and puzzle controls visible. All four piece sets use black outlines. Merida uses a contrast adjustment on the original SVGs. Alpine, Jade and Regal use black strokes in the Blender artwork.

In **Shop → Chess sets**, select the artwork for Alpine, Jade or Regal to inspect it before buying. Use the name or price underneath to buy or equip the set. Drag the board or move the rotation slider. Alpine (30 gems) pairs faceted ice with silver trim, Jade (75 gems) has lotus carvings and veined stone, and Regal (160 gems) uses rosewood, brass and garnets. Each set includes a matching frame and pieces. Owners of earlier piece sets get the matching board automatically. Equipping a set selects its suggested palette. Change it under **Colors** or **Settings → Board color** without spending gems or swapping pieces.

Three.js loads on demand for the collectible boards. The camera looks down during play and the renderer draws only when needed. A Blender image keeps the board playable if WebGL or the model is unavailable.

### Sound effects

**Settings → Sound effects** controls all sounds. The browser generates short effects locally for menus, purchases, selections, moves, captures, replies, promotions, hints, mistakes, retries, passes, solves and map navigation. Piece landings, king falls, annotations, local analysis, XP fills, hops, fireworks and map unlocks have their own cues. Continuous decorative loops are silent. Crossing a stage while scrolling plays a quiet tick, capped at one every 90 ms. Muting also stops active sounds and persists across reloads. Gameplay works without Web Audio.

### Adaptive placement and rating

Each fresh profile draws from unseen puzzles near 1,000 Elo. After every result, the next draw targets the new estimate. Candidates fall within 25 Elo of the closest available match's distance from that estimate. The device saves a random seed so a reload preserves the draw. After placement the closest unseen puzzle wins. Chessi cycles through all 1,000 puzzles before repeating.

The local estimate uses a Bayesian model. For each candidate rating `R` from 100 to 3,000 in steps of 25, start with a normal prior centered at 1,000 with standard deviation 550. For a puzzle rated `P`, the Elo win probability is `E = 1 / (1 + 10^((P − R) / 400))`. Multiply the weight by `E` for a clean solve or `1 − E` for a failed puzzle. One puzzle contributes once, regardless of the number of hints, mistakes or passes. Practice contributes nothing.

The weighted mean is the provisional rating, marked **≈**. Placement ends after at least four results once the weighted standard deviation reaches 165 Elo or less, or after 10 results. That final estimate becomes the starting puzzle Elo. Earlier saves that already completed five placements retain their rating and graph. Puzzle Elo has no conversion to a FIDE rating.

Each rated puzzle, including placement, records a change of **2–7 Elo**. The same formula uses the losing side's pre-puzzle win probability for both outcomes. During placement it uses the provisional estimate. After placement it uses the displayed rating.

```text
win   = +(2 + round(5 × (1 − E)))
loss  = −(2 + round(5 × E))
```

An even match is worth 5 Elo in either direction. Overcoming a harder puzzle earns more, while failing it costs less. The 100 Elo floor can reduce a loss. A first hint or mistake charges the loss once. Further hints, passing and continuing the same failed puzzle never charge again. Older results keep their recorded values.

### Rewards and progression

- Only clean solves earn **3–5 gems** and XP. Multiply the speed factor by `1.5 − E` rounded to the nearest 0.05. Apply that multiplier to a base of 4 gems plus 0.1 per previous consecutive clean solve (up to 1 bonus gem), round to whole gems and limit the result to 3–5. Apply the same multiplier to 25 XP and round separately. All eleven board colors are free in the style shop and Settings. Gems buy three matching board and piece sets and eight map pawns. Purchases equip immediately and remain available on this device. Merida and Pine remain free. The saved `points` balance carries over unchanged.
- Only the player's turns count toward a 15-second target per move. Menus count during a turn. Automatic replies and analysis pause the clock. Speed is 1 through the target, then `sqrt(target / elapsed seconds)` with a floor of 0.6. Time affects rewards only.
- Each of the 15 worlds has 20 squares. Squares cost 25 XP in Pinecrest, increasing by 5 XP per world to 95 XP in Crown Citadel. Partial progress carries over. Every four squares grant one level. At level 76 (18,000 XP) the scenery repeats and accumulated rewards continue.
- Statistics show the clean solve rate across all rated attempts, best streak, Stockfish checks, moves within 150 centipawns of the line and recent results. Older assisted and skipped entries remain readable. The Elo graph plots up to 30 completed ratings starting at the last placement result. Drag across it or use the arrow keys to inspect each rating. A pending penalty enters the graph only after the puzzle ends.

## Data and artwork

[Lichess puzzle database](https://database.lichess.org/#puzzles) (CC0), obtained via the [Ink Knight offline data mirror](https://github.com/beater-studios/ink_knight.koplugin/tree/817e8722e7401251907c0086efcdf68da1813831/ink_knight/data/puzzles). The public archive is preferable to daily puzzle endpoints for offline use, redistribution rights and stable IDs, ratings and solutions. The full archive is unnecessary for this initial static pack. To regenerate, download the five .lua data files at that revision into one directory, then run `node scripts/import.mjs /path/to/directory`. The importer parses data without executing Lua, samples 200 puzzles per difficulty and checks all moves with chess.js. IDs link to https://lichess.org/training/ followed by the puzzle ID.

The 15 worlds draw from 25 additional Blender props in `art/landmarks.py`, with biome-specific choices and repeatable placement by stage. The full-screen map opens after a solve, a pass or from the start screen. Swipe down or roll the mouse wheel up to advance. Swipe up or wheel down to return. The header arrows switch worlds and the crosshair finds your pawn. A single globe projection moves the checkerboard, scenery, stage buttons and pawn together. Neighboring biomes share the same globe. The sky blends as the border rolls through the path. When XP unlocks another world, the pawn jumps from its previous stage to the new one before the unlock message appears. Reduced motion shows the destination immediately. The globe reuses a single camera tween, groups checkerboard drawing by row and lowers the rendering resolution during movement. It restores the display resolution up to 900 pixels after 130 ms of inactivity.

Moves animate on the board. On checkmate the losing king tips over before the transition to the map. Other solves highlight the final square. Reduced motion skips these effects. The map transition uses the View Transition API when available and animates the incoming screen otherwise. **Settings → Animations** follows the device by default. Choose **Full** or **Reduced** to override it on this device, including at launch.

The map models and the five collectible pawns are built in Blender. Run `sh art/render.sh` with Blender 4.3 and ImageMagick 6 on Linux to rebuild the editable scene and WebP assets. Each world atlas stores the sky above three scenery sprites. The canvas draws those sprites at their projected positions. The intermediate PNGs and Blender scenes stay outside version control. No AI-generated imagery is used.

## Modules and licensing

- Run `blender -b --python-exit-code 1 -P art/boards.py` to rebuild the eleven classic board colors and shop previews. Set `BOARD=walnut` to render one finish or `SAVE=1` to keep editable Blender scenes. The camera spans 8.64 units, with a 0.32-unit frame on each side of the playable grid.
- Use `SET=alpine SAVE=1 blender -b --python-exit-code 1 -P art/collections3d.py` for a collectible board, its GLB mesh, neutral texture and shop thumbnail. Substitute `jade` or `regal` for the other finishes. The 9-unit model has a half-unit frame around the playing area.
- Run `blender -b --python-exit-code 1 -P art/pieces.py` to rebuild all 36 flat Alpine, Jade and Regal pieces. Blender renders layered planar shapes with solid colors and an orthographic camera. Use `art/studio.py` for the app icons and firework mask. The board, promotion picker and turn indicator default to [Merida](https://github.com/lichess-org/lila/tree/afb84c4aa5a4133f671e19d6849b166e9284bd32/public/piece/merida) by Armando Hernandez Marroquin. The unmodified SVGs are in `public/merida/` under [GPLv2 or later](public/merida/COPYING.txt). See [source and attribution](public/merida/NOTICE.txt).

- `lib/game.ts` handles matching, scoring and chess positions. `lib/engine.ts` owns the isolated UCI worker. `components/` contains the board, profile, map and dialog. `app/page.tsx` orchestrates the session.
- The repository license covers original code. Third-party assets retain their licenses. [Stockfish.js 18 lite single-threaded](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) by Nathan Rugg and contributors is distributed unmodified from stockfish 18.0.8 under GPLv3. [Corresponding source and build instructions](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) and the license are linked from Settings. Fonts Nunito and DM Sans are distributed under the SIL Open Font License.
