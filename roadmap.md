# Roadmap – Math Tower Defence

Done (engine only, no screens yet):
- src/game: balance, mathGenerator (both grade bands), levels 1-10 + endless, pathing, waves, enemies (incl. flyer, boss), 4 towers, power-ups, adaptive assist, engine, loop, audio
- Vitest tests in src/test (maths, level validity, coin rules, adaptive)

Open:
- src/game/render.ts (canvas drawing) – loop.ts imports it, so the build fails until it exists
- Screens: start, klassetrin, baner, indstillinger, spil (canvas + maths panel + HUD + tower menu + power-ups + result), tutorial tips for level 1
- Settings/progress store (zustand + localStorage), design tokens, fonts, page titles
- Balance: levels 8-10 are too hard in simulation (hpMult 0.8,0.9,1.0,1.05,1.1,1.15,1.2,1.3,1.4,1.5 fixed levels 4-7; ease early waves of 8-10)
