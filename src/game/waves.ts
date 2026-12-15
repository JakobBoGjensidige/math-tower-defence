import { BALANCE } from "./balance";
import { BOSS_TYPES, type EnemyType } from "./types";

export interface SpawnGroup {
  type: EnemyType;
  count: number;
  /** Seconds between each enemy in the group. */
  interval: number;
  /** Seconds after the wave starts before the group begins. */
  delay: number;
  /** Which of the level's paths the group walks. */
  path: number;
}

export interface WaveDef {
  groups: SpawnGroup[];
}

export interface SpawnEvent {
  t: number;
  type: EnemyType;
  path: number;
}

/** Short form for writing levels: g("goblin", 8, 1.2) = 8 goblins, 1.2 s apart. */
export function g(type: EnemyType, count: number, interval: number, delay = 0, path = 0): SpawnGroup {
  return { type, count, interval, delay, path };
}

export function wave(...groups: SpawnGroup[]): WaveDef {
  return { groups };
}

/** Turns a wave into a time-sorted list of single spawns. */
export function flattenWave(w: WaveDef): SpawnEvent[] {
  const events: SpawnEvent[] = [];
  for (const group of w.groups) {
    for (let i = 0; i < group.count; i++) {
      events.push({ t: group.delay + i * group.interval, type: group.type, path: group.path });
    }
  }
  return events.sort((a, b) => a.t - b.t);
}

/** Rough strength of a wave, used to check that waves grow. */
export function waveThreat(w: WaveDef): number {
  return w.groups.reduce((sum, grp) => sum + grp.count * BALANCE.endless.threat[grp.type], 0);
}

/** Campaign HP multiplier for wave n; existing enemies keep their health. */
export function campaignHp(n: number): number {
  const C = BALANCE.campaign;
  return Math.min(C.maxHp, 1 + Math.max(0, n - C.hpAfterWave) * C.hpPerWave);
}

/** Enemy HP and speed multipliers for endless wave n (1-based). */
export function endlessScaling(n: number): { hp: number; speed: number } {
  const E = BALANCE.endless;
  return {
    hp: 1 + E.hpPerWave * (n - 1),
    speed: Math.min(E.maxSpeed, 1 + E.speedPerWave * (n - 1)),
  };
}

const ENDLESS_POOL: readonly EnemyType[] = ["goblin", "wolf", "orc", "knight", "flyer"];
const BASE_INTERVAL: Partial<Record<EnemyType, number>> = {
  goblin: 0.9,
  wolf: 0.55,
  orc: 1.8,
  knight: 1.7,
  flyer: 1.0,
};

/** Builds endless wave n (1-based): more and tougher enemy types the further you get. */
export function generateEndlessWave(n: number, rng: () => number, pathCount: number): WaveDef {
  const E = BALANCE.endless;
  const budget = E.baseBudget + E.budgetPerWave * n + E.budgetCurve * n * n;
  const available = ENDLESS_POOL.filter((t) => n >= E.unlockAt[t]);
  const groupCount = Math.min(available.length, n < 3 ? 1 : n < 7 ? 2 : 3);
  const chosen: EnemyType[] = [];
  const pool = [...available];
  while (chosen.length < groupCount && pool.length > 0) {
    const i = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    const [picked] = pool.splice(i, 1);
    if (picked) chosen.push(picked);
  }
  const groups: SpawnGroup[] = chosen.map((type, i) => {
    const share = budget / chosen.length;
    const count = Math.max(1, Math.min(40, Math.round(share / E.threat[type])));
    const tighten = Math.max(0.45, 1 - n * 0.015);
    return {
      type,
      count,
      interval: Math.max(0.3, (BASE_INTERVAL[type] ?? 1) * tighten),
      delay: i * 3,
      path: Math.min(pathCount - 1, Math.floor(rng() * pathCount)),
    };
  });
  if (n % E.bossEvery === 0) {
    // A new boss each time; after all ten have come they return in bigger groups.
    const k = Math.floor(n / E.bossEvery) - 1;
    const type = BOSS_TYPES[k % BOSS_TYPES.length] ?? "boss";
    groups.push({ type, count: 1 + Math.floor(k / BOSS_TYPES.length), interval: 8, delay: 2, path: 0 });
  }
  return { groups };
}
