import { BALANCE } from "./balance";
import type { Vec } from "./types";
import { g, wave, type WaveDef } from "./waves";

/**
 * Data-driven levels. The field is 960 x 600. Difficulty rises through the map:
 * more paths, shortcuts, locked build pads, tougher enemy mixes, bosses and
 * special mechanics. Every level ends with a boss; the last level sends all ten.
 * The maths never gets harder here.
 */
export interface PadDef extends Vec {
  /** Must be opened by solving a bonus problem. */
  locked?: boolean;
}

export interface Mechanics {
  /** Tower range multiplier (below 1 = fog). */
  fog?: number;
  /** Ground enemies wading through are slowed. */
  river?: { points: Vec[]; width: number };
  /** Flyer speed multiplier (above 1 = tailwind). */
  wind?: number;
  /**
   * A bridge on path `path`. When wave number `afterWave` is over it collapses and
   * enemies meant for that path take path `reroute` instead.
   */
  bridge?: { x: number; y: number; vertical: boolean; path: number; afterWave: number; reroute: number };
}

export type Theme = "meadow" | "forest" | "swamp" | "mountain";

export interface LevelConfig {
  id: number;
  name: string;
  blurb: string;
  theme: Theme;
  /** Each path is a list of corner points from spawn to exit. */
  paths: Vec[][];
  pads: PadDef[];
  startCoins: number;
  hpMult: number;
  speedMult: number;
  waves: WaveDef[];
  mechanics: Mechanics;
  endless?: boolean;
}

const p = (x: number, y: number): Vec => ({ x, y });
const lock = (x: number, y: number): PadDef => ({ x, y, locked: true });

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: "Grønne Enge",
    blurb: "En lang, snoet vej og masser af plads. Nissehøvdingen og Alfa-Ulven kigger forbi.",
    theme: "meadow",
    paths: [[p(-30, 140), p(280, 140), p(280, 330), p(640, 330), p(640, 170), p(820, 170), p(820, 470), p(990, 470)]],
    pads: [p(150, 70), p(200, 215), p(360, 235), p(460, 260), p(460, 400), p(560, 250), p(730, 250), p(730, 100), p(740, 400), p(900, 390), p(880, 550), p(760, 520)],
    startCoins: 100,
    hpMult: 0.9,
    speedMult: 0.9,
    mechanics: {},
    waves: [
      wave(g("goblin", 5, 1.6)),
      wave(g("goblin", 8, 1.3)),
      wave(g("chief", 1, 1), g("goblin", 6, 1.2, 3)),
      wave(g("goblin", 10, 1.0), g("wolf", 5, 0.9, 5)),
      wave(g("goblin", 10, 0.9), g("wolf", 6, 0.8, 4), g("orc", 1, 1, 12)),
      wave(g("alpha", 1, 1), g("wolf", 6, 0.8, 3), g("goblin", 8, 0.9, 8)),
    ],
  },
  {
    id: 2,
    name: "Skovfloden",
    blurb: "Floden gør fjenderne langsomme. Riddernes rustning stopper pile – brug magi!",
    theme: "forest",
    paths: [[p(480, -30), p(480, 150), p(180, 150), p(180, 420), p(780, 420), p(780, 250), p(990, 250)]],
    pads: [p(400, 80), p(330, 230), p(100, 220), p(270, 355), p(480, 500), p(600, 355), p(870, 170), p(870, 350), p(700, 350)],
    startCoins: 100,
    hpMult: 1.0,
    speedMult: 0.95,
    mechanics: { river: { points: [p(-20, 300), p(980, 300)], width: 46 } },
    waves: [
      wave(g("goblin", 10, 1.0)),
      wave(g("wolf", 6, 0.8)),
      wave(g("orc", 3, 2.5), g("goblin", 8, 0.9, 3)),
      wave(g("warlord", 1, 1), g("goblin", 10, 0.9, 4)),
      wave(g("knight", 3, 2.5), g("wolf", 8, 0.7, 5)),
      wave(g("orc", 4, 2), g("knight", 3, 2.2, 4), g("goblin", 10, 0.8, 8)),
      wave(g("blackknight", 1, 1), g("alpha", 1, 1, 10), g("knight", 3, 2.2, 4), g("wolf", 8, 0.6, 14)),
    ],
  },
  {
    id: 3,
    name: "Vindsletten",
    blurb: "To veje og en genvej. Flagermus og Vind-Harpyen flyver lige over tårnene i medvind.",
    theme: "meadow",
    paths: [
      [p(-30, 100), p(760, 100), p(760, 280), p(200, 280), p(200, 460), p(990, 460)],
      [p(-30, 100), p(200, 100), p(200, 460), p(990, 460)],
    ],
    pads: [p(110, 190), p(300, 190), p(660, 190), p(850, 190), p(290, 370), lock(500, 370), p(700, 370), p(480, 190), p(110, 370), p(880, 370), p(880, 550), p(700, 550)],
    startCoins: 100,
    hpMult: 1.0,
    speedMult: 1.0,
    mechanics: { wind: 1.25 },
    waves: [
      wave(g("goblin", 12, 0.9)),
      wave(g("flyer", 4, 1.5), g("goblin", 8, 0.9)),
      wave(g("chief", 1, 1), g("wolf", 10, 0.6, 3, 1)),
      wave(g("orc", 4, 1.8), g("flyer", 5, 1.2, 4)),
      wave(g("harpy", 1, 1), g("flyer", 6, 1.1, 3), g("goblin", 10, 0.8)),
      wave(g("knight", 5, 1.8), g("wolf", 8, 0.5, 5, 1)),
      wave(g("warlord", 1, 1, 0, 1), g("orc", 4, 1.8), g("flyer", 6, 1, 8)),
      wave(g("boss", 1, 1), g("harpy", 1, 1, 14), g("knight", 4, 1.8, 4), g("wolf", 10, 0.5, 10, 1)),
    ],
  },
  {
    id: 4,
    name: "Tågemosen",
    blurb: "Tågen gør, at tårnene ikke kan se så langt. Mose-Uhyret og Bersærker-Tvillingerne lurer.",
    theme: "swamp",
    paths: [
      [p(-30, 200), p(250, 200), p(250, 380), p(560, 380), p(560, 200), p(990, 200)],
      [p(400, 630), p(400, 380), p(560, 380), p(560, 200), p(990, 200)],
    ],
    pads: [p(150, 280), p(330, 300), lock(480, 300), lock(480, 460), p(640, 280), p(800, 120), p(800, 280), p(320, 460), p(150, 120), p(900, 120), p(900, 280)],
    startCoins: 100,
    hpMult: 1.05,
    speedMult: 1.0,
    mechanics: { fog: 0.85 },
    waves: [
      wave(g("goblin", 14, 0.8, 0, 0)),
      wave(g("wolf", 10, 0.6, 0, 1)),
      wave(g("knight", 4, 2, 0, 0), g("goblin", 10, 0.8, 0, 1)),
      wave(g("blackknight", 1, 1, 0, 0), g("flyer", 6, 1.1, 3)),
      wave(g("swampbeast", 1, 1, 0, 0), g("orc", 4, 1.8, 3, 1)),
      wave(g("wolf", 14, 0.45, 0, 0), g("knight", 4, 1.8, 4, 1)),
      wave(g("alpha", 1, 1, 0, 0), g("alpha", 1, 1, 2, 1), g("flyer", 8, 1, 5)),
      wave(g("orc", 8, 1.4, 0, 0), g("knight", 6, 1.5, 0, 1), g("harpy", 1, 1, 8)),
      wave(g("berserker", 1, 1, 0, 0), g("berserker", 1, 1, 0, 1), g("swampbeast", 1, 1, 14, 0), g("flyer", 8, 0.9, 6), g("wolf", 10, 0.5, 18, 1)),
    ],
  },
  {
    id: 5,
    name: "Dragebjerget",
    blurb: "Tre veje, en bro der styrter sammen efter bølge 5 – og til sidst kommer alle bosserne.",
    theme: "mountain",
    paths: [
      [p(-30, 470), p(240, 470), p(240, 130), p(560, 130), p(560, 470), p(990, 470)],
      [p(-30, 470), p(240, 470), p(560, 470), p(990, 470)],
      [p(-30, 130), p(240, 130), p(560, 130), p(560, 470), p(990, 470)],
    ],
    pads: [p(150, 390), p(330, 220), p(470, 220), p(400, 60), lock(400, 390), lock(650, 390), p(820, 390), p(150, 220), p(650, 220), p(480, 550), p(900, 550), p(720, 550)],
    startCoins: 100,
    hpMult: 0.8,
    speedMult: 1.0,
    mechanics: {
      river: { points: [p(-20, 300), p(980, 300)], width: 46 },
      wind: 1.2,
      bridge: { x: 240, y: 300, vertical: true, path: 0, afterWave: 5, reroute: 1 },
    },
    waves: [
      wave(g("goblin", 8, 1.2, 0, 0), g("goblin", 6, 1.2, 4, 2)),
      wave(g("wolf", 10, 0.5, 0, 1), g("knight", 3, 2, 0, 0)),
      wave(g("chief", 1, 1, 0, 0), g("alpha", 1, 1, 4, 2), g("goblin", 10, 0.8, 2, 1)),
      wave(g("orc", 5, 1.6, 0, 2), g("flyer", 6, 1, 0, 0)),
      wave(g("warlord", 1, 1, 0, 0), g("blackknight", 1, 1, 2, 2), g("wolf", 8, 0.5, 6, 1)),
      wave(g("golem", 1, 1, 0, 2), g("knight", 5, 1.6, 2, 1), g("flyer", 6, 1, 6, 2)),
      wave(g("boss", 1, 1, 0, 2), g("harpy", 1, 1, 6, 1), g("goblin", 12, 0.7, 3, 1)),
      wave(g("berserker", 1, 1, 0, 1), g("berserker", 1, 1, 0, 2), g("orc", 6, 1.5, 5, 1)),
      wave(g("swampbeast", 1, 1, 0, 1), g("golem", 1, 1, 4, 2), g("flyer", 10, 0.8, 6, 2), g("wolf", 12, 0.45, 10, 1)),
      // The finale: every boss in a long parade, one after the other.
      wave(
        g("chief", 1, 1, 0, 1),
        g("alpha", 1, 1, 5, 2),
        g("warlord", 1, 1, 14, 1),
        g("blackknight", 1, 1, 22, 2),
        g("harpy", 1, 1, 30, 1),
        g("boss", 1, 1, 40, 2),
        g("berserker", 1, 1, 52, 1),
        g("berserker", 1, 1, 52, 2),
        g("swampbeast", 1, 1, 66, 2),
        g("golem", 1, 1, 80, 2),
        g("dragon", 1, 1, 95, 2),
        g("flyer", 8, 1, 60, 1),
      ),
    ],
  },
];

/** Endless mode: one map, waves are generated as you go (see generateEndlessWave). */
export const ENDLESS_LEVEL: LevelConfig = {
  id: 0,
  name: "Uendelig tilstand",
  blurb: "Bølgerne stopper aldrig og bliver stærkere hver gang. Hvor langt kan du nå?",
  theme: "swamp",
  paths: [
    [p(-30, 130), p(330, 130), p(330, 470), p(630, 470), p(630, 300), p(990, 300)],
    [p(-30, 470), p(330, 470), p(630, 470), p(630, 300), p(990, 300)],
  ],
  pads: [p(150, 210), p(240, 300), p(420, 300), p(150, 390), p(420, 200), p(540, 380), p(720, 390), p(800, 220), p(480, 550)],
  startCoins: BALANCE.endless.startCoins,
  hpMult: 1,
  speedMult: 1,
  mechanics: {},
  waves: [],
  endless: true,
};

/** Endless mode opens after this level is completed. */
export const ENDLESS_UNLOCK_LEVEL = 3;

export function getLevel(id: number): LevelConfig | undefined {
  return id === 0 ? ENDLESS_LEVEL : LEVELS.find((l) => l.id === id);
}
