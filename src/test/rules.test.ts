import { describe, expect, it } from "vitest";

import { AdaptiveTracker, assess, modsForLevel } from "@/game/adaptive";
import { BALANCE } from "@/game/balance";
import { diamondsForStars, mathCoins, starsForLives, streakMultiplier } from "@/game/economy";
import { Game } from "@/game/engine";
import { LEVELS } from "@/game/levels";
import { mulberry32 } from "@/game/rng";
import { upgradeCost } from "@/game/towers";
import { ENEMY_TYPES, isBoss } from "@/game/types";

const level1 = LEVELS[0]!;
const newGame = (): Game => new Game({ level: level1, adaptiveEnabled: false, tutorial: false, rng: mulberry32(1) });
const run = (game: Game, seconds: number): void => {
  for (let i = 0; i < seconds * 60 && !game.result; i++) game.step(1 / 60);
};

describe("coin economy", () => {
  it("3, 5 and 10 correct answers in a row give multipliers", () => {
    expect(streakMultiplier(0)).toBe(1);
    expect(streakMultiplier(2)).toBe(1);
    expect(streakMultiplier(3)).toBeGreaterThan(1);
    expect(streakMultiplier(5)).toBeGreaterThan(streakMultiplier(3));
    expect(streakMultiplier(10)).toBeGreaterThan(streakMultiplier(5));
  });

  it("a correct answer pays coins, a wrong one pays nothing and resets the streak", () => {
    const game = newGame();
    const start = game.coins;
    // 10 reward points pay 20 + 10 x 1.25 = 32.5 coins, rounded to 33
    expect(game.answerMath(true, 10, 3)).toBe(33);
    expect(game.answerMath(true, 10, 3)).toBe(33);
    expect(game.answerMath(true, 10, 3)).toBe(Math.round(32.5 * streakMultiplier(3)));
    expect(game.coins).toBe(start + 66 + Math.round(32.5 * streakMultiplier(3)));
    expect(game.answerMath(false, 10, 3)).toBe(0);
    expect(game.streak).toBe(0);
    expect(game.answerMath(true, 10, 3)).toBe(33);
  });

  it("the game starts with 20 lives and stars follow lives left", () => {
    expect(newGame().lives).toBe(20);
    expect(starsForLives(false, 20)).toBe(0);
    expect(starsForLives(true, 20)).toBe(3);
    expect(starsForLives(true, 12)).toBe(2);
    expect(starsForLives(true, 1)).toBe(1);
  });

  it("building costs coins and selling gives part of them back", () => {
    const game = newGame();
    const start = game.coins;
    expect(game.build(0, "archer")).toBe(true);
    expect(game.coins).toBe(start - BALANCE.towers.archer.levels[0].cost);
    expect(game.build(0, "cannon")).toBe(false);
    const tower = game.towers[0]!;
    expect(game.sell(tower.id)).toBe(true);
    expect(game.coins).toBeLessThan(start);
    expect(game.coins).toBeGreaterThan(start - BALANCE.towers.archer.levels[0].cost);
  });
});

describe("level 1 plays out", () => {
  it("is lost without towers", () => {
    const game = newGame();
    game.callNextWave();
    run(game, 600);
    expect(game.result?.won).toBe(false);
  });

  it("is won comfortably with a few towers and steady maths", () => {
    const game = newGame();
    game.build(1, "archer");
    game.build(2, "archer");
    game.build(3, "cannon");
    game.callNextWave();
    for (let t = 0; t < 900 && !game.result; t += 8) {
      game.answerMath(true, 8, 8);
      for (const pad of game.pads) {
        if (pad.towerId === null && !pad.locked) game.build(pad.id, pad.id % 2 === 0 ? "archer" : "cannon");
      }
      run(game, 8);
    }
    expect(game.result?.won).toBe(true);
    expect(game.result?.stars).toBe(3);
  });
});

describe("adaptive assist", () => {
  it("reacts to three fast correct answers and helps after leaks or slow answers", () => {
    const tracker = new AdaptiveTracker();
    for (let i = 0; i < 3; i++) tracker.recordAnswer(true, 8);
    expect(tracker.update(21).enemyHp).toBeGreaterThan(1);
    tracker.recordLeak(22, 3);
    for (let i = 0; i < 8; i++) tracker.update(23 + i);
    expect(tracker.update(31).enemySpeed).toBeLessThan(1);
    const slow = new AdaptiveTracker();
    for (let i = 0; i < 3; i++) slow.recordAnswer(true, 25);
    expect(slow.update(30).enemySpeed).toBeLessThan(1);
  });
  it("never changes anything by more than 30 %", () => {
    for (const level of [-5, -1, -0.5, 0, 0.5, 1, 5]) {
      for (const value of Object.values(modsForLevel(level))) {
        expect(value).toBeGreaterThanOrEqual(0.7 - 1e-9);
        expect(value).toBeLessThanOrEqual(1.3 + 1e-9);
      }
    }
  });

  it("helps a struggling player and challenges a dominating one", () => {
    const base = { answers: 6, accuracy: 0.7, avgSolveTime: 8, livesLostRecently: 0, secondsSinceLeak: 100 };
    expect(assess(base)).toBe(0);
    expect(assess({ ...base, accuracy: 0.4 })).toBe(-1);
    expect(assess({ ...base, livesLostRecently: 4 })).toBe(-1);
    expect(assess({ ...base, accuracy: 0.95 })).toBe(1);
    expect(assess({ ...base, accuracy: 0.95, secondsSinceLeak: 5 })).toBe(0);

    const help = modsForLevel(-1);
    expect(help.enemySpeed).toBeLessThan(1);
    expect(help.coinBonus).toBeGreaterThan(1);
    const hard = modsForLevel(1);
    expect(hard.enemyHp).toBeGreaterThan(1);
    expect(hard.spawnRate).toBeGreaterThan(1);
  });

  it("moves gradually and returns to normal", () => {
    const tracker = new AdaptiveTracker();
    for (let i = 0; i < 6; i++) tracker.recordAnswer(false, 5);
    const first = tracker.update(10);
    expect(first.enemySpeed).toBeLessThan(1);
    expect(first.enemySpeed).toBeGreaterThan(0.85);
    for (let i = 0; i < 10; i++) tracker.update(10 + i);
    expect(tracker.level).toBe(-1);
    for (let i = 0; i < 8; i++) tracker.recordAnswer(i % 4 !== 0, 8);
    for (let i = 0; i < 10; i++) tracker.update(200 + i);
    expect(tracker.level).toBe(0);
  });
});

describe("diamonds and buffs", () => {
  it("a win gives one diamond per star, a loss gives none", () => {
    expect(diamondsForStars(0)).toBe(0);
    expect(diamondsForStars(1)).toBe(1);
    expect(diamondsForStars(3)).toBe(3);
  });

  it("the tower buff makes every tower you place start at level 2", () => {
    const game = new Game({ level: level1, adaptiveEnabled: false, tutorial: false, buffs: ["towerStart"] });
    game.coins = 1000;
    expect(game.build(0, "archer")).toBe(true);
    expect(game.towers[0]?.level).toBe(1); // level index 1 = shown as level 2
    expect(game.coins).toBe(1000 - BALANCE.towers.archer.levels[0].cost);
  });

  it("without buffs a tower starts at level 1, and the other buffs add coins and lives", () => {
    const plain = newGame();
    plain.build(0, "archer");
    expect(plain.towers[0]?.level).toBe(0);
    const buffed = new Game({ level: level1, adaptiveEnabled: false, tutorial: false, buffs: ["startCoins", "extraLives", "mathBonus"] });
    expect(buffed.coins).toBe(level1.startCoins + 50);
    expect(buffed.lives).toBe(BALANCE.startLives + 5);
    expect(buffed.answerMath(true, 10, 3)).toBe(39);
  });
});

describe("timer at the start of a level", () => {
  it("the first wave starts by itself after 50 seconds", () => {
    const game = newGame();
    expect(game.hud().countdown).toBe(50);
    run(game, 49);
    expect(game.hud().wave).toBe(0);
    run(game, 2);
    expect(game.hud().wave).toBe(1);
  });

  it("starting the first wave early pays a bonus", () => {
    const game = newGame();
    const coins = game.coins;
    game.callNextWave();
    expect(game.coins).toBeGreaterThan(coins);
    expect(game.hud().wave).toBe(1);
  });
});

describe("extra towers", () => {
  it("the crossbow and the lightning tower can be built and both hit flyers", () => {
    const game = newGame();
    game.coins = 1000;
    expect(game.build(0, "crossbow")).toBe(true);
    expect(game.build(1, "storm")).toBe(true);
    expect(game.towers.map((t) => t.type)).toEqual(["crossbow", "storm"]);
    expect(BALANCE.towers.crossbow.hitsAir && BALANCE.towers.storm.hitsAir).toBe(true);
    expect(BALANCE.towers.crossbow.levels[0].range).toBeGreaterThan(BALANCE.towers.archer.levels[2].range);
  });
});

describe("mage strength and tower upgrades", () => {
  it("the mage costs 110 coins and deals 42, 80, 140 and 180 damage by level", () => {
    expect(BALANCE.towers.mage.levels.map((level) => level.cost)).toEqual([110, 110, 170, 280]);
    expect(BALANCE.towers.mage.levels.map((level) => level.damage)).toEqual([42, 80, 140, 180]);
  });

  it("upgrading a mage spends the listed price and raises its damage from 42 to 80", () => {
    const game = newGame();
    game.coins = 1000;
    expect(game.build(0, "mage")).toBe(true);
    const tower = game.towers[0]!;
    expect(game.upgrade(tower.id)).toBe(true);
    expect(tower.level).toBe(1);
    expect(game.coins).toBe(1000 - 110 - 110);
    expect(BALANCE.towers.mage.levels[tower.level]!.damage).toBe(80);
  });
});

describe("trading lives for coins", () => {
  it("5 lives buy 200 coins, and the last 5 lives cannot be sold", () => {
    const game = newGame();
    const coins = game.coins;
    expect(game.tradeLives()).toBe(true);
    expect(game.lives).toBe(15);
    expect(game.coins).toBe(coins + 200);
    game.tradeLives();
    game.tradeLives();
    expect(game.lives).toBe(5);
    expect(game.tradeLives()).toBe(false);
    expect(game.lives).toBe(5);
  });
});

describe("income and level 4", () => {
  it("a right answer pays 25-45 coins before streaks", () => {
    expect(mathCoins(5)).toBeGreaterThanOrEqual(25);
    expect(mathCoins(20)).toBe(45);
  });

  it("every tower can be upgraded to level 4 and no further", () => {
    for (const type of Object.keys(BALANCE.towers) as (keyof typeof BALANCE.towers)[]) {
      const tower = { level: 0, type } as Parameters<typeof upgradeCost>[0];
      for (let i = 0; i < 3; i++) {
        expect(upgradeCost(tower)).not.toBeNull();
        tower.level += 1;
      }
      expect(upgradeCost(tower)).toBeNull();
      expect(BALANCE.towers[type].levels[3].damage).toBeGreaterThan(BALANCE.towers[type].levels[2].damage);
    }
  });

  it("freeze costs 25 coins and lasts 5 seconds", () => {
    expect(BALANCE.powerUps.freeze.cost).toBe(25);
    expect(BALANCE.freezeTime).toBe(5);
  });

  it("clearing a wave pays no free coins", () => {
    const level = LEVELS[0]!;
    const game = new Game({ level, adaptiveEnabled: false, tutorial: false });
    game.callNextWave();
    const afterCall = game.coins;
    for (let i = 0; i < 400 && game.enemies.length === 0; i++) game.step(0.05);
    // remove every enemy as it appears until the wave has been fully sent
    for (let i = 0; i < 4000 && game.hud().wave === 1 && !game.hud().canCallWave; i++) {
      game.enemies = [];
      game.step(0.05);
    }
    game.enemies = [];
    game.step(0.05);
    expect(game.coins).toBe(afterCall);
  });

  it("defeated enemies pay only pocket money: 1-3 coins, bosses at most 40", () => {
    for (const type of ENEMY_TYPES) {
      const bounty = BALANCE.enemies[type].bounty;
      expect(bounty).toBeGreaterThanOrEqual(1);
      expect(bounty).toBeLessThanOrEqual(isBoss(type) ? 40 : 3);
    }
  });

  it("a player who never solves a problem loses every level", () => {
    for (const level of LEVELS) {
      const game = new Game({ level, adaptiveEnabled: true, tutorial: false, rng: mulberry32(7) });
      // spend the start coins on an archer at the first free pad, then only watch
      const pad = game.pads.find((p) => !p.locked)!;
      expect(game.build(pad.id, "archer")).toBe(true);
      for (let i = 0; i < 30 * 1800 && !game.result; i++) {
        game.step(1 / 30);
        const free = game.pads.find((p) => !p.locked && p.towerId === null);
        if (free && game.coins >= BALANCE.towers.archer.levels[0].cost) game.build(free.id, "archer");
      }
      expect(game.result?.won, level.name).toBe(false);
    }
  });
});
