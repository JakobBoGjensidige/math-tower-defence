import type { BuffId, DamageKind, EnemyType, PowerUpType, TowerType } from "./types";

/**
 * Every tunable number in the game lives here.
 * Distances are in field units (the field is 960 x 600), times in seconds.
 */
export const FIELD = { w: 960, h: 600 } as const;
export const GAME_SPEEDS = [1, 2, 5] as const;
export type GameSpeed = (typeof GAME_SPEEDS)[number];

export interface TowerLevelStats {
  /** Price to build (level 1) or to upgrade to this level. */
  cost: number;
  damage: number;
  /** Shots per second. */
  rate: number;
  range: number;
  /** Radius of area damage. */
  splash?: number;
  /** Share of speed removed (0.4 = 40 % slower). */
  slow?: number;
  slowTime?: number;
}

export interface TowerStats {
  name: string;
  hint: string;
  icon: string;
  damageKind: DamageKind;
  hitsAir: boolean;
  levels: readonly [TowerLevelStats, TowerLevelStats, TowerLevelStats, TowerLevelStats];
}

export interface EnemyStats {
  name: string;
  hp: number;
  speed: number;
  /** Share of physical damage blocked. */
  armor: number;
  /** Lives lost when it reaches the exit. */
  lives: number;
  /** Coins for defeating it. */
  bounty: number;
  radius: number;
  flying: boolean;
  spawn?: { type: EnemyType; count: number; every: number };
}

export interface PowerUpStats {
  name: string;
  hint: string;
  icon: string;
  cost: number;
  cooldown: number;
  needsTarget: boolean;
}

export const BALANCE = {
  startLives: 20,
  /** Trade in the game screen: give up lives, get coins. Needs more lives than the price. */
  lifeTrade: { lives: 5, coins: 200 },
  sellRefund: 0.6,
  /** Seconds before the next wave starts by itself. */
  betweenWaves: 25,
  /** Seconds from the start of a level until the first wave starts by itself. */
  firstWaveTimer: 50,
  /** Campaign HP grows after wave 3; pauses and maths stay unchanged. */
  campaign: { hpAfterWave: 3, hpPerWave: 0.1, maxHp: 1.7 },
  earlyCallBonusPerSecond: 1,
  earlyCallBonusMax: 10,
  /** Coins paid each time a wave has been fully defeated. 0: coins come from the maths. */
  waveBonus: 0,
  /** Coins for a right answer = base + perPoint x the problem's reward points (5-20). */
  mathReward: { base: 20, perPoint: 1.25 },
  /** Streak length -> coin multiplier, highest first. */
  streak: [
    { at: 10, multiplier: 2 },
    { at: 5, multiplier: 1.5 },
    { at: 3, multiplier: 1.25 },
  ],
  /** Lives left needed for 3 and 2 stars. */
  stars: { three: 18, two: 10 },
  riverSlow: 0.6,
  bossSlowResist: 0.5,

  towers: {
    archer: {
      name: "Bueskytte",
      hint: "Hurtig og billig. Rammer også flyvere.",
      icon: "🏹",
      damageKind: "physical",
      hitsAir: true,
      levels: [
        { cost: 70, damage: 9, rate: 1.7, range: 140 },
        { cost: 60, damage: 15, rate: 2.0, range: 152 },
        { cost: 110, damage: 24, rate: 2.4, range: 165 },
        { cost: 180, damage: 38, rate: 2.8, range: 180 },
      ],
    },
    cannon: {
      name: "Kanon",
      hint: "Langsom, men rammer mange på én gang.",
      icon: "💣",
      damageKind: "physical",
      hitsAir: false,
      levels: [
        { cost: 110, damage: 24, rate: 0.55, range: 125, splash: 52 },
        { cost: 100, damage: 40, rate: 0.62, range: 135, splash: 60 },
        { cost: 160, damage: 64, rate: 0.7, range: 145, splash: 68 },
        { cost: 260, damage: 100, rate: 0.8, range: 155, splash: 78 },
      ],
    },
    mage: {
      name: "Magiker",
      hint: "Magi går lige igennem rustning. Rammer flyvere.",
      icon: "🔮",
      damageKind: "magic",
      hitsAir: true,
      levels: [
        { cost: 110, damage: 42, rate: 0.9, range: 130 },
        { cost: 110, damage: 80, rate: 1.0, range: 140 },
        { cost: 170, damage: 140, rate: 1.1, range: 150 },
        { cost: 280, damage: 180, rate: 1.2, range: 160 },
      ],
    },
    frost: {
      name: "Frosttårn",
      hint: "Gør fjender på jorden langsomme.",
      icon: "❄️",
      damageKind: "magic",
      hitsAir: false,
      levels: [
        { cost: 90, damage: 3, rate: 1.0, range: 115, slow: 0.35, slowTime: 1.5 },
        { cost: 80, damage: 5, rate: 1.0, range: 125, slow: 0.45, slowTime: 1.8 },
        { cost: 130, damage: 8, rate: 1.1, range: 135, slow: 0.55, slowTime: 2.2 },
        { cost: 200, damage: 12, rate: 1.2, range: 145, slow: 0.65, slowTime: 2.6 },
      ],
    },
    crossbow: {
      name: "Armbrøst",
      hint: "Skyder meget langt og hårdt, men langsomt. Rammer flyvere.",
      icon: "🎯",
      damageKind: "physical",
      hitsAir: true,
      levels: [
        { cost: 130, damage: 55, rate: 0.45, range: 210 },
        { cost: 120, damage: 90, rate: 0.5, range: 225 },
        { cost: 180, damage: 140, rate: 0.55, range: 240 },
        { cost: 290, damage: 220, rate: 0.6, range: 255 },
      ],
    },
    storm: {
      name: "Lyntårn",
      hint: "Lyn rammer flere på én gang, også flyvere og riddere.",
      icon: "⚡",
      damageKind: "magic",
      hitsAir: true,
      levels: [
        { cost: 150, damage: 16, rate: 0.8, range: 120, splash: 45 },
        { cost: 130, damage: 26, rate: 0.9, range: 130, splash: 50 },
        { cost: 200, damage: 48, rate: 1.0, range: 140, splash: 60 },
        { cost: 320, damage: 78, rate: 1.1, range: 150, splash: 70 },
      ],
    },
  } satisfies Record<TowerType, TowerStats>,

  enemies: {
    goblin: { name: "Nisse", hp: 40, speed: 46, armor: 0, lives: 1, bounty: 1, radius: 11, flying: false },
    wolf: { name: "Ulv", hp: 28, speed: 88, armor: 0, lives: 1, bounty: 1, radius: 11, flying: false },
    orc: { name: "Ork", hp: 170, speed: 30, armor: 0, lives: 2, bounty: 2, radius: 15, flying: false },
    knight: { name: "Ridder", hp: 110, speed: 36, armor: 0.6, lives: 2, bounty: 3, radius: 13, flying: false },
    flyer: { name: "Flagermus", hp: 45, speed: 62, armor: 0, lives: 1, bounty: 1, radius: 12, flying: true },
    // Bosses (see BOSS_TYPES). Small bounties: coins come from the maths.
    chief: { name: "Nissehøvdingen", hp: 300, speed: 28, armor: 0, lives: 4, bounty: 10, radius: 18, flying: false },
    alpha: { name: "Alfa-Ulven", hp: 450, speed: 55, armor: 0, lives: 4, bounty: 10, radius: 18, flying: false },
    warlord: { name: "Ork-Krigsherren", hp: 850, speed: 22, armor: 0.1, lives: 5, bounty: 15, radius: 21, flying: false },
    blackknight: { name: "Den Sorte Ridder", hp: 750, speed: 24, armor: 0.65, lives: 5, bounty: 15, radius: 20, flying: false },
    boss: {
      name: "Troldekongen",
      hp: 1600,
      speed: 17,
      armor: 0.25,
      lives: 8,
      bounty: 20,
      radius: 26,
      flying: false,
      spawn: { type: "goblin", count: 2, every: 6 },
    },
    harpy: { name: "Vind-Harpyen", hp: 900, speed: 42, armor: 0, lives: 5, bounty: 15, radius: 20, flying: true },
    swampbeast: { name: "Mose-Uhyret", hp: 2200, speed: 18, armor: 0.2, lives: 8, bounty: 20, radius: 26, flying: false },
    berserker: { name: "Bersærker-Tvillingen", hp: 1400, speed: 26, armor: 0.3, lives: 6, bounty: 15, radius: 22, flying: false },
    golem: { name: "Sten-Golemen", hp: 3200, speed: 14, armor: 0.5, lives: 8, bounty: 25, radius: 27, flying: false },
    dragon: { name: "Dragefyrsten", hp: 2800, speed: 30, armor: 0.2, lives: 10, bounty: 40, radius: 28, flying: true },
  } satisfies Record<EnemyType, EnemyStats>,

  powerUps: {
    meteor: { name: "Meteor", hint: "Tryk på banen for at ramme et område.", icon: "☄️", cost: 60, cooldown: 25, needsTarget: true },
    freeze: { name: "Frys alle", hint: "Alle fjender står stille i 5 sekunder.", icon: "🧊", cost: 25, cooldown: 30, needsTarget: false },
    reinforce: { name: "Forstærkning", hint: "Tryk på vejen: 2 soldater spærrer den.", icon: "🛡️", cost: 70, cooldown: 35, needsTarget: true },
    gold: { name: "Guldfeber", hint: "+50 % mønter i 15 sekunder.", icon: "💰", cost: 40, cooldown: 45, needsTarget: false },
  } satisfies Record<PowerUpType, PowerUpStats>,

  /** Diamonds for a win, by stars (index 0 = no stars). */
  diamondsPerStars: [0, 1, 2, 3],
  /** Buffs bought with diamonds in the menu. `cost` is in diamonds. */
  buffs: {
    towerStart: { name: "Mesterbygger", hint: "Alle tårne du bygger starter på niveau 2.", icon: "🏗️", cost: 5, towerLevel: 1 },
    startCoins: { name: "Skattekiste", hint: "+50 mønter fra start på hver bane.", icon: "🧰", cost: 2, coins: 50 },
    extraLives: { name: "Ekstra hjerter", hint: "+5 liv på hver bane.", icon: "💖", cost: 3, lives: 5 },
    mathBonus: { name: "Klog ugle", hint: "+20 % mønter for rigtige svar.", icon: "🦉", cost: 3, multiplier: 1.2 },
  } satisfies Record<BuffId, { name: string; hint: string; icon: string; cost: number; [extra: string]: string | number }>,

  meteor: { damage: 160, radius: 85 },
  freezeTime: 5,
  goldBoost: { multiplier: 1.5, time: 15 },
  soldier: { hp: 130, dps: 9, time: 22, enemyDps: 14, bossDps: 70 },

  projectileSpeed: { arrow: 520, ball: 300, bolt: 340, meteor: 760 },

  adaptive: {
    /** Largest change the helper may make in either direction. */
    cap: 0.3,
    /** How far the helper moves each time it looks (it looks every `every` seconds). */
    step: 0.15,
    every: 3,
    answerWindow: 8,
    leakWindow: 30,
    strugglingAccuracy: 0.5,
    strugglingLives: 3,
    strugglingSolveTime: 20,
    dominatingAnswers: 3,
    dominatingAccuracy: 0.9,
    dominatingQuietTime: 20,
    dominatingSolveTime: 12,
  },

  endless: {
    startCoins: 100,
    baseBudget: 60,
    budgetPerWave: 28,
    budgetCurve: 1.5,
    hpPerWave: 0.1,
    speedPerWave: 0.015,
    maxSpeed: 1.4,
    bossEvery: 10,
    threat: {
      goblin: 8, wolf: 9, orc: 30, knight: 30, flyer: 14,
      chief: 60, alpha: 90, warlord: 150, blackknight: 180, boss: 300,
      harpy: 200, swampbeast: 380, berserker: 280, golem: 600, dragon: 600,
    } satisfies Record<EnemyType, number>,
    unlockAt: {
      goblin: 1, wolf: 2, orc: 3, knight: 5, flyer: 6,
      chief: 10, alpha: 10, warlord: 10, blackknight: 10, boss: 10,
      harpy: 10, swampbeast: 10, berserker: 10, golem: 10, dragon: 10,
    } satisfies Record<EnemyType, number>,
  },
} as const;

/** Highest tower level index (0 = level 1, so 3 = level 4). */
export const MAX_TOWER_LEVEL = 3;

export function towerStats(type: TowerType): TowerStats {
  return BALANCE.towers[type];
}

export function towerLevelStats(type: TowerType, level: number): TowerLevelStats {
  const levels = towerStats(type).levels;
  return levels[Math.max(0, Math.min(MAX_TOWER_LEVEL, level)) as 0 | 1 | 2 | 3];
}

export function enemyStats(type: EnemyType): EnemyStats {
  return BALANCE.enemies[type];
}
