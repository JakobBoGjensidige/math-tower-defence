import type { AdaptiveMods } from "./adaptive";
import type { LevelConfig } from "./levels";
import type { Path } from "./pathing";
import type { DamageKind, EnemyType, Sfx, TowerType } from "./types";

export interface Enemy {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  path: Path;
  /** Distance walked along its path. */
  dist: number;
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  flying: boolean;
  radius: number;
  lives: number;
  bounty: number;
  slowTimer: number;
  slowFactor: number;
  blocked: boolean;
  alive: boolean;
  spawnTimer: number;
  /** Animation clock. */
  phase: number;
  facing: 1 | -1;
  hitFlash: number;
}

export interface Tower {
  id: number;
  padId: number;
  type: TowerType;
  /** 0, 1 or 2. */
  level: number;
  x: number;
  y: number;
  cooldown: number;
  angle: number;
  invested: number;
  recoil: number;
}

export type ProjectileKind = "arrow" | "ball" | "bolt" | "meteor";

export interface Projectile {
  kind: ProjectileKind;
  x: number;
  y: number;
  tx: number;
  ty: number;
  target: Enemy | null;
  speed: number;
  damage: number;
  damageKind: DamageKind;
  splash: number;
  hitsAir: boolean;
  /** Full flight length, for drawing the arc. */
  total: number;
  done: boolean;
}

export interface Particle {
  kind: "dot" | "ring" | "text";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
  text?: string;
}

export interface Soldier {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  timer: number;
}

export interface PadState {
  id: number;
  x: number;
  y: number;
  locked: boolean;
  towerId: number | null;
}

/** What the tower, enemy and projectile systems need from the running game. */
export interface World {
  level: LevelConfig;
  enemies: Enemy[];
  towers: Tower[];
  projectiles: Projectile[];
  particles: Particle[];
  soldiers: Soldier[];
  time: number;
  freezeTimer: number;
  bridgeCollapsed: boolean;
  mods: AdaptiveMods;
  scaling: { hp: number; speed: number };
  nextId(): number;
  sfx(name: Sfx): void;
  onEnemyKilled(e: Enemy): void;
  onEnemyLeaked(e: Enemy): void;
}
