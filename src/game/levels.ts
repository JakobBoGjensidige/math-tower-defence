import { BALANCE } from "./balance";
import type { Vec } from "./types";
import { g, wave, type WaveDef } from "./waves";

/**
 * Data-driven levels. The field is 960 x 600. Difficulty rises through the map:
 * more paths, shortcuts, fewer and locked build pads, tougher enemy mixes,
 * fewer starting coins and special mechanics. The maths never gets harder here.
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
    blurb: "En lang, snoet vej og masser af plads. Perfekt til at lære spillet.",
    theme: "meadow",
    paths: [[p(-30, 140), p(280, 140), p(280, 330), p(640, 330), p(640, 170), p(820, 170), p(820, 470), p(990, 470)]],
    pads: [p(150, 70), p(200, 215), p(360, 235), p(460, 260), p(460, 400), p(560, 250), p(730, 250), p(730, 100), p(740, 400), p(900, 390)],
    startCoins: 250,
    hpMult: 0.8,
    speedMult: 0.9,
    mechanics: {},
    waves: [
      wave(g("goblin", 5, 1.6)),
      wave(g("goblin", 8, 1.3)),
      wave(g("goblin", 8, 1.2), g("wolf", 3, 1.0, 6)),
      wave(g("goblin", 10, 1.0), g("wolf", 5, 0.9, 5)),
      wave(g("goblin", 12, 0.9), g("wolf", 6, 0.8, 4), g("orc", 1, 1, 12)),
    ],
  },
  {
    id: 2,
    name: "Skovstien",
    blurb: "Ulvene løber hurtigt. Byg tæt på svingene.",
    theme: "forest",
    paths: [[p(-30, 460), p(200, 460), p(200, 200), p(480, 200), p(480, 440), p(760, 440), p(760, 130), p(990, 130)]],
    pads: [p(110, 380), p(280, 330), p(340, 120), p(400, 290), p(560, 360), p(620, 520), p(680, 300), p(850, 210)],
    startCoins: 250,
    hpMult: 0.9,
    speedMult: 0.95,
    mechanics: {},
    waves: [
      wave(g("goblin", 8, 1.2)),
      wave(g("wolf", 6, 0.8)),
      wave(g("goblin", 10, 1.0), g("wolf", 6, 0.7, 6)),
      wave(g("orc", 2, 3), g("goblin", 10, 0.9, 2)),
      wave(g("wolf", 12, 0.5), g("goblin", 8, 1, 8)),
      wave(g("orc", 3, 2.5), g("wolf", 10, 0.6, 4), g("goblin", 12, 0.8, 6)),
    ],
  },
  {
    id: 3,
    name: "Orkpasset",
    blurb: "Store orker kommer over floden. Vandet gør dem langsomme.",
    theme: "meadow",
    paths: [[p(480, -30), p(480, 150), p(180, 150), p(180, 420), p(780, 420), p(780, 250), p(990, 250)]],
    pads: [p(400, 80), p(330, 230), p(100, 220), p(270, 355), p(480, 500), p(600, 355), p(870, 170)],
    startCoins: 250,
    hpMult: 1.0,
    speedMult: 1.0,
    mechanics: { river: { points: [p(-20, 300), p(980, 300)], width: 46 } },
    waves: [
      wave(g("goblin", 10, 1.0)),
      wave(g("orc", 3, 2.5)),
      wave(g("goblin", 12, 0.8), g("wolf", 6, 0.7, 5)),
      wave(g("orc", 4, 2), g("goblin", 8, 0.9, 3)),
      wave(g("wolf", 14, 0.5)),
      wave(g("orc", 6, 1.8), g("goblin", 12, 0.8, 4)),
      wave(g("orc", 6, 1.6), g("wolf", 12, 0.5, 5), g("goblin", 14, 0.7, 8)),
    ],
  },
  {
    id: 4,
    name: "Tvillingevejene",
    blurb: "To veje mødes. Riddernes rustning stopper pile – brug magi!",
    theme: "forest",
    paths: [
      [p(-30, 120), p(300, 120), p(300, 300), p(600, 300), p(600, 480), p(990, 480)],
      [p(-30, 480), p(300, 480), p(300, 300), p(600, 300), p(600, 480), p(990, 480)],
    ],
    pads: [p(150, 200), p(150, 400), lock(220, 300), p(380, 210), p(450, 380), p(520, 220), p(690, 390), p(800, 560)],
    startCoins: 250,
    hpMult: 1.05,
    speedMult: 1.0,
    mechanics: {},
    waves: [
      wave(g("goblin", 8, 1, 0, 0), g("goblin", 8, 1, 2, 1)),
      wave(g("wolf", 8, 0.7, 0, 0), g("orc", 2, 2.5, 0, 1)),
      wave(g("knight", 3, 2.5, 0, 0), g("goblin", 10, 0.8, 0, 1)),
      wave(g("orc", 4, 2, 0, 0), g("wolf", 10, 0.6, 3, 1)),
      wave(g("knight", 4, 2, 0, 1), g("goblin", 14, 0.7, 0, 0)),
      wave(g("orc", 5, 1.8, 0, 0), g("knight", 4, 2, 0, 1), g("wolf", 8, 0.6, 8, 0)),
      wave(g("knight", 6, 1.6, 0, 0), g("orc", 5, 1.8, 0, 1), g("goblin", 16, 0.6, 6, 1), g("wolf", 10, 0.5, 10, 0)),
    ],
  },
  {
    id: 5,
    name: "Troldehulen",
    blurb: "Troldekongen vågner i sidste bølge – og han tager nisser med.",
    theme: "mountain",
    paths: [
      [p(-30, 300), p(200, 300), p(200, 120), p(520, 120), p(520, 300), p(760, 300), p(760, 500), p(990, 500)],
      [p(360, 630), p(360, 440), p(520, 440), p(520, 300), p(760, 300), p(760, 500), p(990, 500)],
    ],
    pads: [p(110, 210), p(290, 210), p(440, 210), lock(440, 360), p(620, 220), p(640, 390), p(850, 410)],
    startCoins: 250,
    hpMult: 1.1,
    speedMult: 1.03,
    mechanics: {},
    waves: [
      wave(g("goblin", 12, 0.8, 0, 0)),
      wave(g("wolf", 10, 0.6, 0, 1)),
      wave(g("orc", 4, 2, 0, 0), g("goblin", 10, 0.8, 0, 1)),
      wave(g("knight", 4, 2, 0, 1), g("wolf", 8, 0.6, 3, 0)),
      wave(g("orc", 6, 1.6, 0, 0), g("knight", 3, 2, 4, 1)),
      wave(g("wolf", 16, 0.45, 0, 0), g("goblin", 12, 0.7, 0, 1)),
      wave(g("knight", 6, 1.5, 0, 0), g("orc", 6, 1.5, 0, 1)),
      wave(g("boss", 1, 1, 0, 0), g("goblin", 12, 1, 5, 1), g("knight", 4, 2.5, 15, 0)),
    ],
  },
  {
    id: 6,
    name: "Vindsletten",
    blurb: "Flagermus flyver lige over tårnene, og medvinden skubber på. Pas på genvejen!",
    theme: "meadow",
    paths: [
      [p(-30, 100), p(760, 100), p(760, 280), p(200, 280), p(200, 460), p(990, 460)],
      [p(-30, 100), p(200, 100), p(200, 460), p(990, 460)],
    ],
    pads: [p(110, 190), p(300, 190), p(660, 190), p(850, 190), p(290, 370), lock(500, 370), p(700, 370), p(480, 190), p(110, 370), p(880, 370)],
    startCoins: 250,
    hpMult: 1.1,
    speedMult: 1.03,
    mechanics: { wind: 1.25 },
    waves: [
      wave(g("goblin", 12, 0.8)),
      wave(g("flyer", 4, 1.5), g("goblin", 8, 0.9)),
      wave(g("wolf", 10, 0.5, 0, 1)),
      wave(g("orc", 5, 1.8), g("flyer", 5, 1.2, 4)),
      wave(g("knight", 5, 1.8), g("wolf", 8, 0.5, 5, 1)),
      wave(g("flyer", 10, 0.9), g("goblin", 14, 0.6)),
      wave(g("orc", 6, 1.5, 0, 1), g("knight", 5, 1.8), g("flyer", 6, 1, 8)),
      wave(g("flyer", 12, 0.8), g("orc", 6, 1.5), g("wolf", 14, 0.45, 6, 1), g("knight", 6, 1.6, 10)),
    ],
  },
  {
    id: 7,
    name: "Tågemosen",
    blurb: "Tågen gør, at tårnene ikke kan se så langt. Få byggepladser – vælg med omhu.",
    theme: "swamp",
    paths: [
      [p(-30, 200), p(250, 200), p(250, 380), p(560, 380), p(560, 200), p(990, 200)],
      [p(400, 630), p(400, 380), p(560, 380), p(560, 200), p(990, 200)],
    ],
    pads: [p(150, 280), p(330, 300), lock(480, 300), lock(480, 460), p(640, 280), p(800, 120), p(800, 280), p(320, 460), p(150, 120)],
    startCoins: 250,
    hpMult: 1.1,
    speedMult: 1.05,
    mechanics: { fog: 0.85 },
    waves: [
      wave(g("goblin", 14, 0.7, 0, 0)),
      wave(g("wolf", 10, 0.5, 0, 1)),
      wave(g("knight", 4, 2, 0, 0), g("goblin", 10, 0.7, 0, 1)),
      wave(g("flyer", 6, 1.1), g("orc", 4, 1.8, 0, 1)),
      wave(g("wolf", 16, 0.4, 0, 0), g("knight", 4, 1.8, 4, 1)),
      wave(g("orc", 8, 1.4, 0, 0), g("flyer", 8, 1, 5)),
      wave(g("knight", 8, 1.4, 0, 1), g("goblin", 16, 0.5, 0, 0)),
      wave(g("orc", 8, 1.3, 0, 0), g("wolf", 14, 0.4, 0, 1), g("flyer", 8, 0.9, 8)),
      wave(g("knight", 10, 1.2, 0, 0), g("orc", 8, 1.3, 0, 1), g("flyer", 10, 0.8, 6), g("wolf", 12, 0.4, 12, 0)),
    ],
  },
  {
    id: 8,
    name: "Tre Baner",
    blurb: "Fjenderne kommer i tre baner på én gang, og ulvene løber i flok.",
    theme: "forest",
    paths: [
      [p(-30, 120), p(720, 120), p(720, 300), p(990, 300)],
      [p(-30, 300), p(990, 300)],
      [p(-30, 480), p(720, 480), p(720, 300), p(990, 300)],
    ],
    pads: [p(200, 210), p(450, 210), p(200, 390), p(450, 390), lock(630, 210), lock(630, 390), p(840, 220), p(840, 390), p(330, 210), p(330, 390)],
    startCoins: 300,
    hpMult: 1.1,
    speedMult: 1.05,
    mechanics: { river: { points: [p(540, -20), p(540, 620)], width: 44 } },
    waves: [
      wave(g("goblin", 8, 0.8, 0, 0), g("goblin", 8, 0.8, 0, 2)),
      wave(g("wolf", 8, 0.45, 0, 1)),
      wave(g("wolf", 8, 0.45, 0, 0), g("wolf", 8, 0.45, 3, 2), g("orc", 3, 2, 0, 1)),
      wave(g("knight", 5, 1.6, 0, 1), g("goblin", 12, 0.6, 0, 0), g("goblin", 12, 0.6, 0, 2)),
      wave(g("flyer", 8, 0.9, 0, 1), g("wolf", 12, 0.4, 0, 1)),
      wave(g("orc", 5, 1.5, 0, 0), g("orc", 5, 1.5, 0, 2), g("knight", 4, 1.8, 4, 1)),
      wave(g("wolf", 12, 0.35, 0, 0), g("wolf", 12, 0.35, 2, 1), g("wolf", 12, 0.35, 4, 2)),
      wave(g("knight", 6, 1.4, 0, 0), g("knight", 6, 1.4, 0, 2), g("flyer", 10, 0.8, 5, 1), g("orc", 5, 1.5, 0, 1)),
      wave(g("orc", 8, 1.2, 0, 1), g("knight", 6, 1.4, 0, 0), g("knight", 6, 1.4, 0, 2), g("wolf", 16, 0.35, 8, 1), g("flyer", 10, 0.8, 10, 0)),
    ],
  },
  {
    id: 9,
    name: "Den Faldende Bro",
    blurb: "Efter bølge 5 styrter broen sammen, og fjenderne tager genvejen langs bunden.",
    theme: "mountain",
    paths: [
      [p(-30, 470), p(240, 470), p(240, 130), p(560, 130), p(560, 470), p(990, 470)],
      [p(-30, 470), p(240, 470), p(560, 470), p(990, 470)],
    ],
    pads: [p(150, 390), p(330, 220), p(470, 220), p(400, 60), lock(400, 390), lock(650, 390), p(820, 390), p(150, 220), p(650, 220), p(480, 550)],
    startCoins: 250,
    hpMult: 1.1,
    speedMult: 1.05,
    mechanics: {
      river: { points: [p(-20, 300), p(980, 300)], width: 46 },
      wind: 1.2,
      bridge: { x: 240, y: 300, vertical: true, path: 0, afterWave: 5, reroute: 1 },
    },
    waves: [
      wave(g("goblin", 14, 0.7)),
      wave(g("wolf", 10, 0.5), g("goblin", 6, 1, 6, 1)),
      wave(g("orc", 6, 1.6), g("flyer", 5, 1.2)),
      wave(g("knight", 6, 1.5), g("wolf", 8, 0.5, 5, 1)),
      wave(g("orc", 6, 1.4), g("knight", 5, 1.6, 5), g("flyer", 8, 0.9)),
      wave(g("goblin", 20, 0.5)),
      wave(g("knight", 8, 1.3), g("wolf", 14, 0.4, 4)),
      wave(g("orc", 10, 1.2), g("flyer", 10, 0.8, 4)),
      wave(g("knight", 10, 1.2), g("orc", 8, 1.3, 3), g("wolf", 16, 0.35, 10)),
      wave(g("orc", 12, 1.1), g("knight", 10, 1.2, 2), g("flyer", 14, 0.7, 6), g("wolf", 16, 0.35, 12)),
    ],
  },
  {
    id: 10,
    name: "Dragebjerget",
    blurb: "Tre veje, tåge, medvind og Troldekongen selv. Hold hovedet koldt!",
    theme: "mountain",
    paths: [
      [p(-30, 100), p(300, 100), p(300, 300), p(660, 300), p(660, 500), p(990, 500)],
      [p(-30, 300), p(300, 300), p(660, 300), p(660, 500), p(990, 500)],
      [p(-30, 520), p(480, 520), p(480, 300), p(660, 300), p(660, 500), p(990, 500)],
    ],
    pads: [p(220, 190), lock(390, 220), p(400, 390), lock(570, 390), p(570, 220), p(750, 410), p(150, 385), p(840, 410)],
    startCoins: 300,
    hpMult: 1.1,
    speedMult: 1.05,
    mechanics: { fog: 0.88, wind: 1.2 },
    waves: [
      wave(g("goblin", 10, 0.7, 0, 0), g("goblin", 10, 0.7, 0, 2)),
      wave(g("wolf", 10, 0.45, 0, 1), g("knight", 3, 2, 0, 0)),
      wave(g("orc", 5, 1.6, 0, 2), g("flyer", 6, 1, 0, 0)),
      wave(g("knight", 6, 1.5, 0, 1), g("wolf", 10, 0.4, 3, 0), g("goblin", 12, 0.6, 0, 2)),
      wave(g("flyer", 10, 0.8, 0, 1), g("orc", 6, 1.4, 0, 0)),
      wave(g("knight", 8, 1.3, 0, 1), g("orc", 6, 1.4, 0, 2), g("wolf", 12, 0.4, 5, 0)),
      wave(g("wolf", 14, 0.35, 0, 0), g("wolf", 14, 0.35, 2, 2), g("flyer", 8, 0.8, 5, 1)),
      wave(g("orc", 8, 1.2, 0, 1), g("knight", 6, 1.4, 0, 0), g("knight", 6, 1.4, 0, 2)),
      wave(g("flyer", 14, 0.7, 0, 0), g("goblin", 20, 0.4, 0, 1), g("orc", 6, 1.3, 6, 0)),
      wave(g("knight", 10, 1.1, 0, 1), g("orc", 8, 1.2, 0, 2), g("wolf", 16, 0.35, 6, 0)),
      wave(g("orc", 10, 1.1, 0, 0), g("knight", 8, 1.2, 0, 2), g("flyer", 12, 0.7, 4, 1), g("wolf", 14, 0.35, 10, 1)),
      wave(g("boss", 1, 1, 0, 1), g("knight", 8, 1.5, 4, 0), g("orc", 8, 1.5, 6, 2), g("flyer", 12, 0.8, 12, 0), g("wolf", 14, 0.4, 20, 1)),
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
