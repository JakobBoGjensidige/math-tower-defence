import { BALANCE } from "./balance";

/** Coin multiplier for a run of correct answers: 3, 5 and 10 in a row pay more. */
export function streakMultiplier(streak: number): number {
  for (const tier of BALANCE.streak) {
    if (streak >= tier.at) return tier.multiplier;
  }
  return 1;
}

/** Coins for a right answer, before streak and buffs, from the problem's reward points. */
export function mathCoins(reward: number): number {
  return BALANCE.mathReward.base + reward * BALANCE.mathReward.perPoint;
}

/** Stars for a finished level: 0 when lost, otherwise 1-3 by lives left. */
export function starsForLives(won: boolean, livesLeft: number): number {
  if (!won) return 0;
  if (livesLeft >= BALANCE.stars.three) return 3;
  if (livesLeft >= BALANCE.stars.two) return 2;
  return 1;
}

/** Diamonds for a finished level: none when lost, otherwise more for more stars. */
export function diamondsForStars(stars: number): number {
  return BALANCE.diamondsPerStars[Math.max(0, Math.min(3, stars))] ?? 0;
}
