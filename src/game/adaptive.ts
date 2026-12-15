import { BALANCE } from "./balance";

/** Multipliers the helper applies to the game. 1 means "no change". */
export interface AdaptiveMods {
  enemySpeed: number;
  enemyHp: number;
  spawnRate: number;
  coinBonus: number;
}

export const NEUTRAL_MODS: AdaptiveMods = { enemySpeed: 1, enemyHp: 1, spawnRate: 1, coinBonus: 1 };

export interface Performance {
  answers: number;
  accuracy: number;
  avgSolveTime: number;
  livesLostRecently: number;
  secondsSinceLeak: number;
}

/** -1 = the player needs help, 1 = the player is far ahead, 0 = leave things alone. */
export function assess(p: Performance): -1 | 0 | 1 {
  const A = BALANCE.adaptive;
  if (p.livesLostRecently >= A.strugglingLives) return -1;
  if (p.answers >= 4 && p.accuracy < A.strugglingAccuracy) return -1;
  if (p.answers >= 3 && p.avgSolveTime > A.strugglingSolveTime) return -1;
  if (
    p.answers >= A.dominatingAnswers &&
    p.accuracy > A.dominatingAccuracy &&
    p.secondsSinceLeak >= A.dominatingQuietTime &&
    p.avgSolveTime <= A.dominatingSolveTime
  ) {
    return 1;
  }
  return 0;
}

/** level runs from -1 (most help) to 1 (most challenge); changes never exceed the cap. */
export function modsForLevel(level: number): AdaptiveMods {
  const cap = BALANCE.adaptive.cap;
  const l = Math.max(-1, Math.min(1, level));
  if (l < 0) {
    return { enemySpeed: 1 + cap * l, enemyHp: 1, spawnRate: 1, coinBonus: 1 - cap * l };
  }
  return { enemySpeed: 1, enemyHp: 1 + cap * l, spawnRate: 1 + cap * l, coinBonus: 1 };
}

export class AdaptiveTracker {
  level = 0;
  private answers: { correct: boolean; solveTime: number }[] = [];
  private leaks: { t: number; lives: number }[] = [];
  private lastLeak = 0;

  recordAnswer(correct: boolean, solveTime: number): void {
    this.answers.push({ correct, solveTime });
    if (this.answers.length > BALANCE.adaptive.answerWindow) this.answers.shift();
  }

  recordLeak(t: number, lives: number): void {
    this.leaks.push({ t, lives });
    this.lastLeak = t;
  }

  performance(now: number): Performance {
    const A = BALANCE.adaptive;
    this.leaks = this.leaks.filter((l) => now - l.t <= A.leakWindow);
    const n = this.answers.length;
    const correct = this.answers.filter((a) => a.correct).length;
    const time = this.answers.reduce((s, a) => s + a.solveTime, 0);
    return {
      answers: n,
      accuracy: n === 0 ? 1 : correct / n,
      avgSolveTime: n === 0 ? 0 : time / n,
      livesLostRecently: this.leaks.reduce((s, l) => s + l.lives, 0),
      secondsSinceLeak: now - this.lastLeak,
    };
  }

  /** Looks at recent play and moves one small step towards helping or challenging. */
  update(now: number): AdaptiveMods {
    const target = assess(this.performance(now));
    const step = BALANCE.adaptive.step;
    if (this.level < target) this.level = Math.min(target, this.level + step);
    else if (this.level > target) this.level = Math.max(target, this.level - step);
    return modsForLevel(this.level);
  }
}
