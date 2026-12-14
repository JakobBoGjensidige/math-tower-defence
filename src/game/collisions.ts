import { burst, ring } from "./effects";
import type { Enemy, World } from "./entities";
import type { DamageKind } from "./types";

/** Height above the ground at which flyers are drawn and hit. */
export const FLY_HEIGHT = 24;

export function inRange(x: number, y: number, e: Enemy, range: number): boolean {
  return Math.hypot(e.x - x, e.y - y) <= range + e.radius;
}

/** Armor only blocks physical damage; magic goes straight through. */
export function damageEnemy(w: World, e: Enemy, amount: number, kind: DamageKind): void {
  if (!e.alive) return;
  e.hp -= kind === "physical" ? amount * (1 - e.armor) : amount;
  e.hitFlash = 0.12;
  if (e.hp <= 0) {
    e.alive = false;
    w.onEnemyKilled(e);
  }
}

export function splashDamage(
  w: World,
  x: number,
  y: number,
  radius: number,
  amount: number,
  kind: DamageKind,
  hitsAir: boolean,
): void {
  for (const e of w.enemies) {
    if (!e.alive || (e.flying && !hitsAir)) continue;
    if (inRange(x, y, e, radius)) damageEnemy(w, e, amount, kind);
  }
}

export function updateProjectiles(w: World, dt: number): void {
  for (const p of w.projectiles) {
    if (p.done) continue;
    if (p.target) {
      if (p.target.alive) {
        p.tx = p.target.x;
        p.ty = p.target.y - (p.target.flying ? FLY_HEIGHT : 0);
      } else {
        p.target = null;
      }
    }
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const d = Math.hypot(dx, dy);
    const stepLen = p.speed * dt;
    if (d > stepLen) {
      p.x += (dx / d) * stepLen;
      p.y += (dy / d) * stepLen;
      continue;
    }
    p.x = p.tx;
    p.y = p.ty;
    p.done = true;
    if (p.splash > 0) {
      splashDamage(w, p.tx, p.ty, p.splash, p.damage, p.damageKind, p.hitsAir);
      if (p.kind === "bolt") {
        ring(w, p.tx, p.ty, p.splash, "#c4a5ff", 0.3);
        burst(w, p.tx, p.ty, "#e9d5ff", 10, 110, 3);
        continue;
      }
      const big = p.kind === "meteor";
      ring(w, p.tx, p.ty, p.splash, big ? "#ff7a1a" : "#ffb347", big ? 0.55 : 0.35);
      burst(w, p.tx, p.ty, big ? "#ff5a1f" : "#ffcc66", big ? 34 : 14, big ? 190 : 120, big ? 5 : 3.5);
      burst(w, p.tx, p.ty, "#5b5b5b", big ? 14 : 6, 70, 4);
      w.sfx("boom");
    } else if (p.target) {
      damageEnemy(w, p.target, p.damage, p.damageKind);
      burst(w, p.tx, p.ty, p.kind === "bolt" ? "#e9a8ff" : "#fff3c4", p.kind === "bolt" ? 7 : 4, 70, 2.5);
    }
  }
  if (w.projectiles.some((p) => p.done)) w.projectiles = w.projectiles.filter((p) => !p.done);
}
