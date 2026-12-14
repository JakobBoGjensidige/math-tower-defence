export interface Vec {
  x: number;
  y: number;
}
export type TowerType = "archer" | "cannon" | "mage" | "frost" | "crossbow" | "storm";
export type EnemyType = "goblin" | "wolf" | "orc" | "knight" | "flyer" | "boss";
export type PowerUpType = "meteor" | "freeze" | "reinforce" | "gold";
export type BuffId = "towerStart" | "startCoins" | "extraLives" | "mathBonus";
export const BUFF_IDS: readonly BuffId[] = ["towerStart", "startCoins", "extraLives", "mathBonus"];
export type DamageKind = "physical" | "magic";
export type Sfx =
  | "coin"
  | "wrong"
  | "arrow"
  | "cannon"
  | "magic"
  | "frost"
  | "boom"
  | "build"
  | "sell"
  | "leak"
  | "wave"
  | "win"
  | "lose"
  | "unlock"
  | "freeze";

export const TOWER_TYPES: readonly TowerType[] = ["archer", "cannon", "mage", "frost", "crossbow", "storm"];
export const ENEMY_TYPES: readonly EnemyType[] = [
  "goblin",
  "wolf",
  "orc",
  "knight",
  "flyer",
  "boss",
];
export const POWERUP_TYPES: readonly PowerUpType[] = ["meteor", "freeze", "reinforce", "gold"];
