import { describe, expect, it } from "vitest";

import { BALANCE } from "@/game/balance";
import { Game } from "@/game/engine";
import { spawnEnemy } from "@/game/enemies";
import { LEVELS } from "@/game/levels";
import { campaignHp } from "@/game/waves";

describe("late-wave pressure", () => {
  it("keeps the first three waves unchanged and raises later HP by 10% per wave", () => {
    expect([1, 2, 3].map(campaignHp)).toEqual([1, 1, 1]);
    expect(campaignHp(4)).toBeCloseTo(1.1);
    expect(campaignHp(7)).toBeCloseTo(1.4);
    expect(campaignHp(10)).toBeCloseTo(1.7);
    expect(campaignHp(100)).toBeCloseTo(1.7);
  });

  it("scales new normal enemies and bosses, not enemies already on the field", () => {
    const level = LEVELS[0]!;
    const game = new Game({ level, adaptiveEnabled: false, tutorial: false });
    const path = game.paths[0]!;
    const old = spawnEnemy(game, "goblin", path);
    const oldHp = old.hp;
    game.waveIndex = 2;
    game.callNextWave();
    expect(game.scaling.hp).toBeCloseTo(level.hpMult * 1.1);
    expect(old.hp).toBe(oldHp);
    for (const type of ["goblin", "chief"] as const) {
      const enemy = spawnEnemy(game, type, path);
      expect(enemy.maxHp).toBeCloseTo(BALANCE.enemies[type].hp * level.hpMult * 1.1);
    }
    expect(game.scaling.speed).toBe(level.speedMult);
  });

  it("keeps the 50 second opening and 25 second wave pause", () => {
    const level = { ...LEVELS[0]!, waves: [{ groups: [] }, { groups: [] }] };
    const game = new Game({ level, adaptiveEnabled: false, tutorial: false });
    expect(game.hud().countdown).toBe(50);
    game.callNextWave();
    game.step(1 / 60);
    expect(game.hud().countdown).toBe(25);
  });

  it("adds two usable rear-defence locations to each campaign map", () => {
    for (const level of LEVELS) {
      const rear = level.pads.slice(-2);
      expect(rear).toHaveLength(2);
      for (const pad of rear) {
        expect(pad.x).toBeGreaterThanOrEqual(700);
        expect(pad.locked).not.toBe(true);
      }
    }
  });
});