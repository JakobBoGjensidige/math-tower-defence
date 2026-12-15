import { describe, expect, it } from "vitest";

import { BALANCE, FIELD, towerLevelStats } from "@/game/balance";
import { ENDLESS_LEVEL, LEVELS, type LevelConfig } from "@/game/levels";
import { buildPath, distToPolyline } from "@/game/pathing";
import { mulberry32 } from "@/game/rng";
import { BOSS_TYPES, ENEMY_TYPES, isBoss, TOWER_TYPES } from "@/game/types";
import { endlessScaling, flattenWave, generateEndlessWave, waveThreat } from "@/game/waves";

const ALL: LevelConfig[] = [...LEVELS, ENDLESS_LEVEL];
const cheapestTower = Math.min(...TOWER_TYPES.map((t) => towerLevelStats(t, 0).cost));
const inside = (x: number, y: number): boolean => x >= 0 && x <= FIELD.w && y >= 0 && y <= FIELD.h;

describe("level config", () => {
  it("has 5 handcrafted levels numbered 1-5", () => {
    expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5]);
  });

  for (const level of ALL) {
    describe(`${level.id}: ${level.name}`, () => {
      const paths = level.paths.map((pts) => buildPath(pts));

      it("paths run from outside the field to outside the field", () => {
        expect(level.paths.length).toBeGreaterThan(0);
        for (const pts of level.paths) {
          expect(pts.length).toBeGreaterThanOrEqual(2);
          const first = pts[0];
          const last = pts[pts.length - 1];
          expect(first && !inside(first.x, first.y)).toBe(true);
          expect(last && !inside(last.x, last.y)).toBe(true);
          // Everything between spawn and exit stays on the map.
          for (const pt of pts.slice(1, -1)) expect(inside(pt.x, pt.y)).toBe(true);
        }
      });

      it("pads sit beside a path, on the map, clear of each other and the river", () => {
        const river = level.mechanics.river;
        level.pads.forEach((pad, i) => {
          const label = `pad ${i} (${pad.x},${pad.y})`;
          expect(pad.x, label).toBeGreaterThanOrEqual(40);
          expect(pad.x, label).toBeLessThanOrEqual(FIELD.w - 40);
          expect(pad.y, label).toBeGreaterThanOrEqual(50);
          expect(pad.y, label).toBeLessThanOrEqual(FIELD.h - 34);
          const nearest = Math.min(...paths.map((path) => distToPolyline(pad, path.points)));
          expect(nearest, `${label} is on the path`).toBeGreaterThanOrEqual(52);
          expect(nearest, `${label} is too far from the path`).toBeLessThanOrEqual(105);
          if (river) expect(distToPolyline(pad, river.points), `${label} in river`).toBeGreaterThanOrEqual(river.width / 2 + 26);
          level.pads.forEach((other, j) => {
            if (j > i) expect(Math.hypot(pad.x - other.x, pad.y - other.y), `${label} vs pad ${j}`).toBeGreaterThanOrEqual(60);
          });
        });
      });

      it("always leaves room to build and coins for a first tower", () => {
        expect(level.pads.filter((pad) => !pad.locked).length).toBeGreaterThanOrEqual(4);
        expect(level.startCoins).toBeGreaterThanOrEqual(cheapestTower);
      });

      it("every pad can reach the path even in fog", () => {
        const fog = level.mechanics.fog ?? 1;
        const shortest = Math.min(...TOWER_TYPES.map((t) => towerLevelStats(t, 0).range)) * fog;
        for (const pad of level.pads) {
          const nearest = Math.min(...paths.map((path) => distToPolyline(pad, path.points)));
          expect(nearest).toBeLessThan(shortest + 11);
        }
      });

      it("waves are valid", () => {
        if (level.endless) {
          expect(level.waves).toHaveLength(0);
          return;
        }
        expect(level.waves.length).toBeGreaterThanOrEqual(5);
        for (const w of level.waves) {
          expect(w.groups.length).toBeGreaterThan(0);
          for (const grp of w.groups) {
            expect(ENEMY_TYPES).toContain(grp.type);
            expect(Number.isInteger(grp.count) && grp.count > 0).toBe(true);
            expect(grp.interval).toBeGreaterThan(0);
            expect(grp.delay).toBeGreaterThanOrEqual(0);
            expect(grp.path).toBeGreaterThanOrEqual(0);
            expect(grp.path).toBeLessThan(level.paths.length);
          }
          const events = flattenWave(w);
          expect(events).toHaveLength(w.groups.reduce((s, grp) => s + grp.count, 0));
          for (let i = 1; i < events.length; i++) {
            expect(events[i]?.t ?? 0).toBeGreaterThanOrEqual(events[i - 1]?.t ?? 0);
          }
        }
      });

      it("mechanics point at real paths and waves", () => {
        const { bridge, fog, wind } = level.mechanics;
        if (fog !== undefined) expect(fog > 0.5 && fog < 1).toBe(true);
        if (wind !== undefined) expect(wind > 1 && wind <= 1.5).toBe(true);
        if (bridge) {
          expect(bridge.path).toBeLessThan(level.paths.length);
          expect(bridge.reroute).toBeLessThan(level.paths.length);
          expect(bridge.reroute).not.toBe(bridge.path);
          expect(bridge.afterWave).toBeGreaterThan(0);
          expect(bridge.afterWave).toBeLessThan(level.waves.length);
          const path = paths[bridge.path];
          expect(path && distToPolyline(bridge, path.points)).toBeLessThan(5);
        }
      });
    });
  }

  it("every level starts with 100 coins: enough for one cheap tower, the rest comes from the maths", () => {
    for (const level of ALL) expect(level.startCoins).toBe(100);
    expect(BALANCE.waveBonus).toBe(0);
  });

  it("levels get longer, and the map gets harder from first to last", () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i]?.waves.length ?? 0).toBeGreaterThan(LEVELS[i - 1]?.waves.length ?? 0);
    }
    const [first, last] = [LEVELS[0], LEVELS[4]];
    expect(first?.paths).toHaveLength(1);
    expect(last?.paths).toHaveLength(3);
    expect(first?.mechanics).toEqual({});
    expect(first?.pads.some((pad) => pad.locked)).toBe(false);
    expect(last?.pads.some((pad) => pad.locked)).toBe(true);
  });

  it("new enemies and mechanics arrive gradually", () => {
    const firstLevelWith = (type: string): number =>
      LEVELS.find((l) => l.waves.some((w) => w.groups.some((grp) => grp.type === type)))?.id ?? -1;
    expect(firstLevelWith("wolf")).toBe(1);
    expect(firstLevelWith("knight")).toBe(2);
    expect(firstLevelWith("flyer")).toBe(3);
    expect(LEVELS.find((l) => l.mechanics.river)?.id).toBe(2);
    expect(LEVELS.find((l) => l.mechanics.wind)?.id).toBe(3);
    expect(LEVELS.find((l) => l.mechanics.fog)?.id).toBe(4);
    expect(LEVELS.find((l) => l.mechanics.bridge)?.id).toBe(5);
  });

  it("every level ends with a boss and has at least two bosses", () => {
    for (const level of LEVELS) {
      const last = level.waves[level.waves.length - 1];
      expect(last?.groups.some((grp) => isBoss(grp.type)), level.name).toBe(true);
      const bosses = new Set(level.waves.flatMap((w) => w.groups.map((grp) => grp.type)).filter(isBoss));
      expect(bosses.size, level.name).toBeGreaterThanOrEqual(2);
    }
  });

  it("there are ten bosses and the last wave of the last level sends them all", () => {
    expect(BOSS_TYPES).toHaveLength(10);
    const finale = LEVELS[4]?.waves[LEVELS[4].waves.length - 1];
    const sent = new Set(finale?.groups.map((grp) => grp.type));
    for (const boss of BOSS_TYPES) expect(sent.has(boss), boss).toBe(true);
  });
});

describe("endless waves", () => {
  it("are valid for 60 waves and keep getting stronger", () => {
    const rng = mulberry32(42);
    const threats: number[] = [];
    for (let n = 1; n <= 60; n++) {
      const w = generateEndlessWave(n, rng, ENDLESS_LEVEL.paths.length);
      expect(w.groups.length).toBeGreaterThan(0);
      for (const grp of w.groups) {
        expect(grp.count).toBeGreaterThan(0);
        expect(grp.interval).toBeGreaterThan(0);
        expect(grp.path).toBeLessThan(ENDLESS_LEVEL.paths.length);
        expect(n).toBeGreaterThanOrEqual(BALANCE.endless.unlockAt[grp.type]);
      }
      expect(w.groups.some((grp) => isBoss(grp.type))).toBe(n % BALANCE.endless.bossEvery === 0);
      threats.push(waveThreat(w) * endlessScaling(n).hp);
    }
    expect(threats[9] ?? 0).toBeGreaterThan((threats[0] ?? 0) * 3);
    expect(threats[49] ?? 0).toBeGreaterThan((threats[9] ?? 0) * 3);
    expect(endlessScaling(30).hp).toBeGreaterThan(endlessScaling(5).hp);
    expect(endlessScaling(500).speed).toBe(BALANCE.endless.maxSpeed);
  });
});
