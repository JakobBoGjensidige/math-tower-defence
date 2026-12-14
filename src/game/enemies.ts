import { BALANCE, enemyStats } from "./balance";
import { damageEnemy } from "./collisions";
import type { Enemy, Soldier, World } from "./entities";
import { distToPolyline, pointAt, type Path } from "./pathing";
import type { EnemyType } from "./types";

export function spawnEnemy(w: World, type: EnemyType, path: Path, dist = 0): Enemy {
  const def = enemyStats(type);
  const hp = def.hp * w.scaling.hp * w.mods.enemyHp * BALANCE.enemyHpScale;
  const pos = pointAt(path, dist);
  const e: Enemy = {
    id: w.nextId(),
    type,
    x: pos.x,
    y: pos.y,
    path,
    dist,
    hp,
    maxHp: hp,
    speed: def.speed * w.scaling.speed,
    armor: def.armor,
    flying: def.flying,
    radius: def.radius,
    lives: def.lives,
    bounty: def.bounty,
    slowTimer: 0,
    slowFactor: 0,
    blocked: false,
    alive: true,
    spawnTimer: def.spawn?.every ?? 0,
    phase: Math.random() * 6,
    facing: 1,
    hitFlash: 0,
  };
  w.enemies.push(e);
  return e;
}

function inRiver(w: World, e: Enemy): boolean {
  const { river, bridge } = w.level.mechanics;
  if (!river) return false;
  if (bridge && !w.bridgeCollapsed && Math.hypot(e.x - bridge.x, e.y - bridge.y) < 44) return false;
  return distToPolyline(e, river.points) < river.width / 2;
}

export function updateEnemies(w: World, dt: number): void {
  const frozen = w.freezeTimer > 0;
  const wind = w.level.mechanics.wind ?? 1;
  const minions: { type: EnemyType; path: Path; dist: number }[] = [];
  for (const e of w.enemies) {
    if (!e.alive) continue;
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.slowTimer > 0) {
      e.slowTimer -= dt;
      if (e.slowTimer <= 0) e.slowFactor = 0;
    }
    if (frozen) continue;
    e.phase += dt;

    const spawn = enemyStats(e.type).spawn;
    if (spawn) {
      e.spawnTimer -= dt;
      if (e.spawnTimer <= 0) {
        e.spawnTimer = spawn.every;
        for (let i = 0; i < spawn.count; i++) {
          minions.push({ type: spawn.type, path: e.path, dist: Math.max(0, e.dist - 22 * (i + 1)) });
        }
      }
    }

    let blocker: Soldier | undefined;
    if (!e.flying) {
      blocker = w.soldiers.find((s) => s.hp > 0 && Math.hypot(s.x - e.x, s.y - e.y) < e.radius + 13);
    }
    e.blocked = blocker !== undefined;
    if (blocker) {
      blocker.hp -= (e.type === "boss" ? BALANCE.soldier.bossDps : BALANCE.soldier.enemyDps) * dt;
      continue;
    }

    let v = e.speed * w.mods.enemySpeed;
    if (e.slowTimer > 0) v *= 1 - e.slowFactor;
    if (e.flying) v *= wind;
    else if (inRiver(w, e)) v *= BALANCE.riverSlow;
    e.dist += v * dt;
    if (e.dist >= e.path.length) {
      e.alive = false;
      w.onEnemyLeaked(e);
      continue;
    }
    const pos = pointAt(e.path, e.dist);
    if (Math.abs(pos.x - e.x) > 0.01) e.facing = pos.x > e.x ? 1 : -1;
    e.x = pos.x;
    e.y = pos.y;
  }
  for (const m of minions) spawnEnemy(w, m.type, m.path, m.dist);
  if (w.enemies.some((e) => !e.alive)) w.enemies = w.enemies.filter((e) => e.alive);
}

/** Soldiers stand on the path, hit the enemies they hold back and leave after a while. */
export function updateSoldiers(w: World, dt: number): void {
  for (const s of w.soldiers) {
    s.timer -= dt;
    if (s.hp <= 0) continue;
    const foe = w.enemies.find((e) => e.alive && e.blocked && Math.hypot(e.x - s.x, e.y - s.y) < e.radius + 16);
    if (foe) damageEnemy(w, foe, BALANCE.soldier.dps * dt, "physical");
  }
  if (w.soldiers.some((s) => s.hp <= 0 || s.timer <= 0)) {
    w.soldiers = w.soldiers.filter((s) => s.hp > 0 && s.timer > 0);
  }
}
