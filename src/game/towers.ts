import { BALANCE, MAX_TOWER_LEVEL, towerLevelStats, towerStats } from "./balance";
import { damageEnemy, FLY_HEIGHT, inRange } from "./collisions";
import { ring } from "./effects";
import type { Enemy, Tower, World } from "./entities";
import { isBoss, type TowerType } from "./types";

/** Range after the level's fog (if any) is applied. */
export function towerRange(w: World, type: TowerType, level: number): number {
  return towerLevelStats(type, level).range * (w.level.mechanics.fog ?? 1);
}

/** The enemy in range that has come furthest towards the exit. */
export function findTarget(w: World, x: number, y: number, range: number, hitsAir: boolean): Enemy | null {
  let best: Enemy | null = null;
  let bestProgress = -1;
  for (const e of w.enemies) {
    if (!e.alive || (e.flying && !hitsAir) || !inRange(x, y, e, range)) continue;
    const progress = e.dist / e.path.length;
    if (progress > bestProgress) {
      best = e;
      bestProgress = progress;
    }
  }
  return best;
}

export function updateTowers(w: World, dt: number): void {
  for (const t of w.towers) {
    t.cooldown -= dt;
    t.recoil = Math.max(0, t.recoil - dt * 4);
    if (t.cooldown > 0) continue;
    const def = towerStats(t.type);
    const stats = towerLevelStats(t.type, t.level);
    const range = towerRange(w, t.type, t.level);

    if (t.type === "frost") {
      let hit = false;
      for (const e of w.enemies) {
        if (!e.alive || e.flying || !inRange(t.x, t.y, e, range)) continue;
        hit = true;
        const slow = (stats.slow ?? 0) * (isBoss(e.type) ? BALANCE.bossSlowResist : 1);
        e.slowFactor = Math.max(e.slowFactor, slow);
        e.slowTimer = Math.max(e.slowTimer, stats.slowTime ?? 0);
        damageEnemy(w, e, stats.damage, def.damageKind);
      }
      if (hit) {
        t.cooldown = 1 / stats.rate;
        t.recoil = 1;
        ring(w, t.x, t.y, range, "#9be7ff", 0.45);
        w.sfx("frost");
      } else {
        t.cooldown = 0;
      }
      continue;
    }

    const target = findTarget(w, t.x, t.y, range, def.hitsAir);
    if (!target) {
      t.cooldown = 0;
      continue;
    }
    const ty = target.y - (target.flying ? FLY_HEIGHT : 0);
    t.angle = Math.atan2(ty - (t.y - 20), target.x - t.x);
    t.cooldown = 1 / stats.rate;
    t.recoil = 1;
    const cannon = t.type === "cannon";
    const magic = t.type === "mage" || t.type === "storm";
    const kind = cannon ? "ball" : magic ? "bolt" : "arrow";
    w.projectiles.push({
      kind,
      x: t.x,
      y: t.y - 22,
      tx: target.x,
      ty,
      target: cannon ? null : target,
      speed: BALANCE.projectileSpeed[kind],
      damage: stats.damage,
      damageKind: def.damageKind,
      splash: stats.splash ?? 0,
      hitsAir: def.hitsAir,
      total: Math.max(1, Math.hypot(target.x - t.x, ty - (t.y - 22))),
      done: false,
    });
    w.sfx(cannon ? "cannon" : magic ? "magic" : "arrow");
  }
}

export function upgradeCost(t: Tower): number | null {
  return t.level >= MAX_TOWER_LEVEL ? null : towerLevelStats(t.type, t.level + 1).cost;
}

export function sellValue(t: Tower): number {
  return Math.floor(t.invested * BALANCE.sellRefund);
}
