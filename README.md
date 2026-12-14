# Math Tower Defence

Build a browser game called "Math Tower Defence" (UI language: Danish). It is a Kingdom Rush-style tower defence game where the player earns coins by solving math problems and spends coins on towers, upgrades and power-ups. Stack: React + TypeScript + Tailwind, game rendered on an HTML5 <canvas> (requestAnimationFrame loop, fixed timestep), no backend needed. Persist progress and settings in localStorage. Must work on desktop and tablet (responsive canvas, touch + mouse).

## 1. Screens
- Start screen: title, "Spil", "Vælg klassetrin", "Baner", "Indstillinger".
- Grade select: 4.-6. klasse and 7.-9. klasse (stored in settings, changeable between levels; show a sub-slider "Let / Normal / Svær" that shifts the math difficulty inside the chosen grade band).
- Level select: map with level nodes, stars (1-3) per level, locked levels until the previous is completed.
- Game screen: canvas battlefield + side panel with the math panel, coin counter, lives, wave counter, power-up bar, pause button.
- Result screen: stars, coins earned, correct-answer %, "Næste bane" / "Prøv igen".

## 2. Core gameplay
- Enemies walk along fixed path(s) from spawn to exit; each that reaches the exit costs lives (20 lives at start).
- Build slots (fixed pads along the path, Kingdom Rush style). Click a pad -> radial menu to build a tower; click a tower -> upgrade / sell.
- Towers (4 types, each with 3 upgrade levels): Archer (fast, single target, cheap), Cannon (area damage, slow), Mage (magic damage, ignores armor), Frost (slows enemies). Use simple vector/SVG-style art drawn on canvas; cute, readable, colorful.
- Enemy types: Goblin (basic), Wolf (fast), Orc (tanky), Armored knight (physical armor), Flyer (ignores ground path, flies straight; only Archer/Mage can hit), Boss (every ~5th level, large HP, spawns minions).
- Waves: between waves a "Start næste bølge" button with an early-call bonus.
- Power-ups (bought with coins, cooldown-based): Meteor (area damage), Freeze all (3 s), Reinforcements (2 soldiers block the path), Gold boost (+50% coins for 15 s).

## 3. The math-for-coins mechanic (core loop)
- A persistent math panel always shows ONE current problem with a numeric keypad + text input (Enter to submit). Correct answer -> coins (+ small streak bonus: 3, 5, 10 in a row give multipliers) and a new problem instantly. Wrong answer -> no coins, streak reset, gentle shake feedback, show the correct answer briefly. No time-out penalty; the game keeps running while the child answers (real-time pressure comes from the map, not from a timer on the question).
- Problem generator is a pure, unit-testable module `src/game/mathGenerator.ts` with `generateProblem(grade: '4-6' | '7-9', level: 'easy'|'normal'|'hard', rng)` returning `{ text, answer, type, tolerance? }`. Always generate answers that are clean (integers or finite decimals; fractions answered as decimal or "a/b" input, accept both). Never repeat the same problem twice in a row; mix operation types randomly with weighting so the player sees variety.
- 4.-6. klasse content: addition, subtraction, multiplication, division (incl. with remainder-free results, multi-digit), fractions (add/subtract with same and different denominators, simplify, fraction of a number), decimals (add/subtract/multiply/divide by whole numbers), simple two-step problems (e.g. 3 × 4 + 5), place value and rounding.
- 7.-9. klasse content: negative numbers (all four operations), linear equations (x + 7 = 3, 3x - 4 = 11, 2(x + 3) = 14), percent (percent of a number, percent increase/decrease, find the whole), powers and square roots, order of operations with parentheses, simple ratios/proportions, area/perimeter/Pythagoras (integer triples), simple expressions evaluation (e.g. value of 2a + 3 when a = -2).
- The easy/normal/hard slider scales number size and number of steps within the grade band, but the maths difficulty should NOT escalate with level number. Keep it constant for the chosen setting.
- Coin rewards scale with problem complexity (e.g. 5-20 coins).

## 4. Difficulty dynamics (IMPORTANT: difficulty comes mainly from the map, not the maths)
Implement a data-driven level system (`src/game/levels.ts`, each level is a config object) where difficulty rises through level characteristics:
- Path: more paths and forks (1 path -> 2 merging paths -> 3 lanes), longer vs. shorter routes, shortcuts that make enemies arrive faster.
- Build pads: fewer pads and worse positions in later levels; some pads are "locked" and must be cleared by solving a bonus problem.
- Enemy composition: later levels introduce armor, flyers, fast packs, bosses and mixed waves; number of enemies and wave count increase; enemy HP/speed scale with a per-level multiplier.
- Starting coins and income pressure: later levels start with fewer coins so the player must keep solving to survive.
- Special map mechanics introduced gradually: a bridge that collapses after wave X, fog (shorter tower range), a river that slows ground enemies, wind that speeds flyers.
- Create 10 handcrafted levels with these escalations (tutorial level 1 is very easy), plus an "Uendelig tilstand" (endless mode) with procedurally generated waves where enemy HP/speed and spawn mix scale per wave.
- Adaptive assist ("dynamisk sværhedsgrad"): track recent performance (accuracy, solve speed, lives lost). If the player is struggling (e.g. losing lives fast, accuracy < 50%), slightly reduce enemy speed and grant a small coin bonus; if the player is dominating (no leaks, accuracy > 90%), slightly increase enemy HP/spawn rate. Cap adjustments to ±15% and keep it invisible to the player except a subtle "Hjælpsom tilstand" badge if enabled in settings (toggle on/off).

## 5. Architecture and quality
- Separate game engine (`src/game/`: engine loop, entities, towers, enemies, waves, pathing, collisions, levels, mathGenerator, adaptive) from React UI (`src/components/`). Use a typed game state store (zustand or useReducer) and keep the canvas loop outside React renders.
- Keep all balance numbers (tower cost, damage, range, enemy HP, rewards) in a single `src/game/balance.ts` config so they are easy to tune.
- Add Vitest unit tests for the math generator (answers are correct, no division by zero, no duplicates in a row, grade-band bounds) and for the wave/level config validity.
- Visual style: bright, friendly fantasy cartoon look (green meadows, dirt path, wooden UI panels), large readable fonts for children, accessible colors. Add simple sound effects (WebAudio, mute toggle) and small particle effects for coin pickup, hits and explosions.
- Include a short in-game tutorial for level 1 (tooltips: solve a problem -> get coins -> build a tower).

Start with: project scaffold, start/grade/level screens, game engine with level 1 (single path), 2 tower types (Archer, Cannon), 3 enemy types (Goblin, Wolf, Orc), the full math generator for both grade bands, coin economy and the result screen. Then continue with the remaining towers, power-ups, levels 2-10, flyers/boss, and endless mode.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/deed0aa7-80ed-4552-85a7-f923706a28cd).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
