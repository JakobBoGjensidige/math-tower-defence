import { AdaptiveTracker, NEUTRAL_MODS, type AdaptiveMods } from "./adaptive";
import { BALANCE, GAME_SPEEDS, enemyStats, towerLevelStats, type GameSpeed } from "./balance";
import { updateProjectiles } from "./collisions";
import { diamondsForStars, mathCoins, starsForLives, streakMultiplier } from "./economy";
import { burst, floatText, ring, updateParticles } from "./effects";
import { spawnEnemy, updateEnemies, updateSoldiers } from "./enemies";
import type { Enemy, PadState, Particle, Projectile, Soldier, Tower, World } from "./entities";
import type { LevelConfig } from "./levels";
import { buildPath, nearestOnPath, pointAt, type Path } from "./pathing";
import { sellValue, towerRange, updateTowers, upgradeCost } from "./towers";
import { isBoss, type BuffId, type PowerUpType, type Sfx, type TowerType } from "./types";
import { campaignHp, endlessScaling, flattenWave, generateEndlessWave, type SpawnEvent } from "./waves";

export type Selection =
  | { kind: "pad"; padId: number; x: number; y: number }
  | {
      kind: "tower";
      towerId: number;
      x: number;
      y: number;
      type: TowerType;
      level: number;
      upgradeCost: number | null;
      sellValue: number;
      range: number;
    };

export interface GameResult {
  levelId: number;
  endless: boolean;
  won: boolean;
  stars: number;
  /** Diamonds won (only on a win). */
  diamonds: number;
  coinsEarned: number;
  correct: number;
  total: number;
  /** Share of answers that were right, 0-100. */
  accuracy: number;
  livesLeft: number;
  /** Waves completed. */
  wave: number;
}

/** Everything the React side panel shows. Pushed about ten times a second. */
export interface HudState {
  coins: number;
  lives: number;
  wave: number;
  /** 0 = endless. */
  totalWaves: number;
  canCallWave: boolean;
  callBonus: number;
  countdown: number | null;
  streak: number;
  multiplier: number;
  paused: boolean;
  speed: GameSpeed;
  assist: boolean;
  goldBoost: number;
  cooldowns: Record<PowerUpType, number>;
  aiming: PowerUpType | null;
  selection: Selection | null;
  bonusPad: number | null;
  /** 0 solve, 1 build, 2 start wave, -1 no tutorial. */
  tutorialStep: number;
  result: GameResult | null;
}

export interface GameOptions {
  level: LevelConfig;
  adaptiveEnabled: boolean;
  tutorial: boolean;
  /** Buffs bought with diamonds in the menu. */
  buffs?: readonly BuffId[];
  onHud?: (hud: HudState) => void;
  onEnd?: (result: GameResult) => void;
  sfx?: (name: Sfx) => void;
  rng?: () => number;
}

const STEP_HUD = 0.1;

/**
 * The whole simulation. It knows nothing about React or the canvas, so it can be
 * stepped in tests. `step(dt)` advances the world; the UI calls the action methods.
 */
export class Game implements World {
  readonly level: LevelConfig;
  readonly paths: Path[];
  readonly flyPaths: Path[];
  readonly pads: PadState[];
  enemies: Enemy[] = [];
  towers: Tower[] = [];
  projectiles: Projectile[] = [];
  particles: Particle[] = [];
  soldiers: Soldier[] = [];
  time = 0;
  freezeTimer = 0;
  goldTimer = 0;
  bridgeCollapsed = false;
  mods: AdaptiveMods = NEUTRAL_MODS;
  scaling: { hp: number; speed: number };

  coins: number;
  lives: number = BALANCE.startLives;
  waveIndex = -1;
  paused = false;
  speed: GameSpeed = 1;
  result: GameResult | null = null;
  selection: Selection | null = null;
  aiming: PowerUpType | null = null;
  bonusPad: number | null = null;
  streak = 0;
  tutorialStep: number;
  stats = { correct: 0, total: 0, coinsEarned: 0 };
  cooldowns: Record<PowerUpType, number> = { meteor: 0, freeze: 0, reinforce: 0, gold: 0 };

  private queue: SpawnEvent[] = [];
  private waveClock = 0;
  private spawning = false;
  /** Waves fully spawned whose clear bonus is not paid yet. */
  private wavesOwed = 0;
  private countdown: number = BALANCE.firstWaveTimer;
  private ids = 1;
  private hudClock = 0;
  private adaptClock = 0;
  private readonly adaptive = new AdaptiveTracker();
  private readonly buildLevel: number;
  private readonly mathBonus: number;
  private readonly opts: GameOptions;
  private readonly rng: () => number;

  constructor(opts: GameOptions) {
    this.opts = opts;
    this.level = opts.level;
    this.rng = opts.rng ?? Math.random;
    this.paths = opts.level.paths.map((pts) => buildPath(pts));
    this.flyPaths = opts.level.paths.map((pts) => {
      const a = pts[0] ?? { x: 0, y: 0 };
      const b = pts[pts.length - 1] ?? a;
      return buildPath([a, b], false);
    });
    this.pads = opts.level.pads.map((pad, id) => ({
      id,
      x: pad.x,
      y: pad.y,
      locked: pad.locked === true,
      towerId: null,
    }));
    const has = (id: BuffId): boolean => opts.buffs?.includes(id) === true;
    this.coins = opts.level.startCoins + (has("startCoins") ? BALANCE.buffs.startCoins.coins : 0);
    if (has("extraLives")) this.lives += BALANCE.buffs.extraLives.lives;
    this.buildLevel = has("towerStart") ? BALANCE.buffs.towerStart.towerLevel : 0;
    this.mathBonus = has("mathBonus") ? BALANCE.buffs.mathBonus.multiplier : 1;
    this.scaling = { hp: opts.level.hpMult, speed: opts.level.speedMult };
    this.tutorialStep = opts.tutorial ? 0 : -1;
    this.pushHud();
  }

  // ------------------------------------------------------------ World hooks
  nextId(): number {
    return this.ids++;
  }

  sfx(name: Sfx): void {
    this.opts.sfx?.(name);
  }

  onEnemyKilled(e: Enemy): void {
    const coins = this.earn(e.bounty);
    burst(this, e.x, e.y, isBoss(e.type) ? "#ff6b4a" : "#ffe08a", isBoss(e.type) ? 40 : 8, 100, 3);
    if (coins > 0) floatText(this, e.x, e.y - 16, `+${coins}`, "#ffd84a", 14);
    if (isBoss(e.type)) {
      ring(this, e.x, e.y, 90, "#ffb347", 0.6);
      this.sfx("boom");
    }
  }

  onEnemyLeaked(e: Enemy): void {
    this.lives = Math.max(0, this.lives - e.lives);
    this.adaptive.recordLeak(this.time, e.lives);
    floatText(this, Math.max(40, Math.min(920, e.x)), Math.max(40, Math.min(560, e.y)), `-${e.lives} ❤`, "#ff5a5a", 18);
    this.sfx("leak");
  }

  // ------------------------------------------------------------ Simulation
  get totalWaves(): number {
    return this.level.endless ? 0 : this.level.waves.length;
  }

  private get hasMoreWaves(): boolean {
    return this.level.endless === true || this.waveIndex + 1 < this.level.waves.length;
  }

  step(dt: number): void {
    if (this.paused || this.result) return;
    this.time += dt;
    this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    this.goldTimer = Math.max(0, this.goldTimer - dt);
    for (const key of Object.keys(this.cooldowns) as PowerUpType[]) {
      this.cooldowns[key] = Math.max(0, this.cooldowns[key] - dt);
    }

    this.updateWaves(dt);
    updateSoldiers(this, dt);
    updateEnemies(this, dt);
    updateTowers(this, dt);
    updateProjectiles(this, dt);
    updateParticles(this, dt);

    this.adaptClock += dt;
    if (this.adaptClock >= BALANCE.adaptive.every) {
      this.adaptClock = 0;
      this.mods = this.opts.adaptiveEnabled ? this.adaptive.update(this.time) : NEUTRAL_MODS;
    }

    if (this.wavesOwed > 0 && !this.spawning && this.enemies.length === 0 && this.lives > 0) {
      const coins = this.earn(BALANCE.waveBonus * this.wavesOwed);
      this.wavesOwed = 0;
      if (coins > 0) {
        floatText(this, 480, 120, `Bølge klaret: +${coins}`, "#ffd84a", 20);
        this.sfx("coin");
      }
    }

    if (this.lives <= 0) {
      this.finish(false);
    } else if (!this.level.endless && this.waveIndex >= 0 && !this.hasMoreWaves && !this.spawning && this.enemies.length === 0) {
      this.finish(true);
    }

    this.hudClock += dt;
    if (this.hudClock >= STEP_HUD) this.pushHud();
  }

  private updateWaves(dt: number): void {
    if (this.spawning) {
      this.waveClock += dt * this.mods.spawnRate;
      while (this.queue.length > 0 && (this.queue[0]?.t ?? Infinity) <= this.waveClock) {
        const ev = this.queue.shift();
        if (ev) this.spawn(ev);
      }
      if (this.queue.length === 0) {
        this.spawning = false;
        this.wavesOwed += 1;
        this.countdown = this.hasMoreWaves ? BALANCE.betweenWaves : Infinity;
      }
    } else if (this.hasMoreWaves) {
      this.countdown -= dt;
      if (this.countdown <= 0) this.startWave();
    }
  }

  private spawn(ev: SpawnEvent): void {
    const bridge = this.level.mechanics.bridge;
    let index = Math.min(ev.path, this.paths.length - 1);
    if (bridge && this.bridgeCollapsed && index === bridge.path) index = bridge.reroute;
    const path = enemyStats(ev.type).flying ? this.flyPaths[index] : this.paths[index];
    if (!path) return;
    spawnEnemy(this, ev.type, path);
    if (isBoss(ev.type)) {
      floatText(this, 480, 150, `Boss: ${enemyStats(ev.type).name}!`, "#ffb347", 26);
      this.sfx("boom");
    }
  }

  private startWave(): void {
    this.waveIndex += 1;
    const n = this.waveIndex + 1;
    const def = this.level.endless
      ? generateEndlessWave(n, this.rng, this.paths.length)
      : this.level.waves[this.waveIndex];
    this.scaling = this.level.endless
      ? endlessScaling(n)
      : { hp: this.level.hpMult * campaignHp(n), speed: this.level.speedMult };
    this.queue = def ? flattenWave(def) : [];
    this.waveClock = 0;
    this.spawning = true;
    this.countdown = Infinity;
    this.tutorialStep = -1;
    const bridge = this.level.mechanics.bridge;
    if (bridge && !this.bridgeCollapsed && this.waveIndex >= bridge.afterWave) {
      this.bridgeCollapsed = true;
      burst(this, bridge.x, bridge.y, "#a9743c", 30, 150, 5);
      ring(this, bridge.x, bridge.y, 70, "#d9f1ff", 0.6);
      floatText(this, bridge.x + 40, bridge.y - 30, "Broen styrter sammen!", "#ffffff", 20);
      this.sfx("boom");
    }
    this.sfx("wave");
  }

  private finish(won: boolean): void {
    if (this.result) return;
    const { correct, total, coinsEarned } = this.stats;
    const stars = starsForLives(won, this.lives);
    this.result = {
      levelId: this.level.id,
      endless: this.level.endless === true,
      won,
      stars,
      diamonds: diamondsForStars(stars),
      coinsEarned,
      correct,
      total,
      accuracy: total === 0 ? 0 : Math.round((correct / total) * 100),
      livesLeft: this.lives,
      wave: won ? this.waveIndex + 1 : Math.max(0, this.waveIndex),
    };
    this.selection = null;
    this.aiming = null;
    this.bonusPad = null;
    this.sfx(won ? "win" : "lose");
    this.opts.onEnd?.(this.result);
    this.pushHud();
  }

  // ------------------------------------------------------------ Economy
  /** Adds coins, with the gold-boost power-up applied. Returns what was added. */
  private earn(base: number): number {
    const boost = this.goldTimer > 0 ? BALANCE.goldBoost.multiplier : 1;
    const coins = Math.round(base * boost);
    this.coins += coins;
    this.stats.coinsEarned += coins;
    return coins;
  }

  /** Reports an answer from the maths panel. Returns the coins paid out. */
  answerMath(correct: boolean, reward: number, solveSeconds: number): number {
    if (this.result) return 0;
    this.stats.total += 1;
    this.adaptive.recordAnswer(correct, solveSeconds);
    if (!correct) {
      this.streak = 0;
      this.sfx("wrong");
      this.pushHud();
      return 0;
    }
    this.stats.correct += 1;
    this.streak += 1;
    const coins = this.earn(mathCoins(reward) * streakMultiplier(this.streak) * this.mods.coinBonus * this.mathBonus);
    if (this.tutorialStep === 0) this.tutorialStep = 1;
    this.sfx("coin");
    this.pushHud();
    return coins;
  }

  /** Reports an answer to a bonus problem; a correct one opens the locked pad. */
  answerBonus(correct: boolean, solveSeconds: number): void {
    if (this.result) return;
    this.stats.total += 1;
    this.adaptive.recordAnswer(correct, solveSeconds);
    if (correct) {
      this.stats.correct += 1;
      this.streak += 1;
      const pad = this.bonusPad === null ? undefined : this.pads[this.bonusPad];
      if (pad) {
        pad.locked = false;
        burst(this, pad.x, pad.y, "#ffe08a", 18, 110, 3.5);
        floatText(this, pad.x, pad.y - 26, "Låst op!", "#ffffff", 18);
        this.selection = { kind: "pad", padId: pad.id, x: pad.x, y: pad.y };
      }
      this.bonusPad = null;
      this.sfx("unlock");
    } else {
      this.streak = 0;
      this.sfx("wrong");
    }
    this.pushHud();
  }

  cancelBonus(): void {
    this.bonusPad = null;
    this.pushHud();
  }

  // ------------------------------------------------------------ Player actions
  callNextWave(): void {
    if (this.result || this.spawning || !this.hasMoreWaves) return;
    const bonus = this.callBonus();
    if (bonus > 0) {
      const coins = this.earn(bonus);
      floatText(this, 480, 60, `Tidlig start: +${coins}`, "#ffd84a", 20);
      this.sfx("coin");
    }
    this.startWave();
    this.pushHud();
  }

  private callBonus(): number {
    if (!Number.isFinite(this.countdown)) return 0;
    return Math.min(
      BALANCE.earlyCallBonusMax,
      Math.max(0, Math.ceil(this.countdown * BALANCE.earlyCallBonusPerSecond)),
    );
  }

  build(padId: number, type: TowerType): boolean {
    const pad = this.pads[padId];
    const cost = towerLevelStats(type, 0).cost;
    if (!pad || pad.locked || pad.towerId !== null || this.coins < cost || this.result) return false;
    this.coins -= cost;
    const tower: Tower = {
      id: this.nextId(),
      padId,
      type,
      level: this.buildLevel,
      x: pad.x,
      y: pad.y,
      cooldown: 0,
      angle: -Math.PI / 2,
      invested: cost,
      recoil: 0,
    };
    this.towers.push(tower);
    pad.towerId = tower.id;
    this.selection = null;
    burst(this, pad.x, pad.y, "#e8d2a6", 12, 90, 3.5);
    if (this.tutorialStep === 1) this.tutorialStep = 2;
    this.sfx("build");
    this.pushHud();
    return true;
  }

  upgrade(towerId: number): boolean {
    const tower = this.towers.find((t) => t.id === towerId);
    if (!tower || this.result) return false;
    const cost = upgradeCost(tower);
    if (cost === null || this.coins < cost) return false;
    this.coins -= cost;
    tower.level += 1;
    tower.invested += cost;
    burst(this, tower.x, tower.y - 20, "#fff1a8", 16, 100, 3.5);
    this.selection = this.towerSelection(tower);
    this.sfx("build");
    this.pushHud();
    return true;
  }

  /** Pays lives for coins. Never allowed to take the last life. */
  tradeLives(): boolean {
    const { lives, coins } = BALANCE.lifeTrade;
    if (this.result || this.lives <= lives) return false;
    this.lives -= lives;
    this.coins += coins;
    floatText(this, 480, 90, `-${lives} ❤  +${coins} mønter`, "#ffd84a", 20);
    this.sfx("coin");
    this.pushHud();
    return true;
  }

  sell(towerId: number): boolean {
    const tower = this.towers.find((t) => t.id === towerId);
    if (!tower || this.result) return false;
    const value = sellValue(tower);
    this.coins += value;
    this.towers = this.towers.filter((t) => t !== tower);
    const pad = this.pads[tower.padId];
    if (pad) pad.towerId = null;
    this.selection = null;
    floatText(this, tower.x, tower.y - 20, `+${value}`, "#ffd84a", 16);
    this.sfx("sell");
    this.pushHud();
    return true;
  }

  canUsePowerUp(type: PowerUpType): boolean {
    return !this.result && this.cooldowns[type] <= 0 && this.coins >= BALANCE.powerUps[type].cost;
  }

  /** Starts a power-up. Meteor and reinforcements then wait for a tap on the map. */
  usePowerUp(type: PowerUpType): void {
    if (this.aiming === type) {
      this.aiming = null;
    } else if (this.canUsePowerUp(type)) {
      const def = BALANCE.powerUps[type];
      if (def.needsTarget) {
        this.aiming = type;
        this.selection = null;
      } else {
        this.payPowerUp(type);
        if (type === "freeze") {
          this.freezeTimer = BALANCE.freezeTime;
          this.sfx("freeze");
        } else {
          this.goldTimer = BALANCE.goldBoost.time;
          this.sfx("coin");
        }
      }
    }
    this.pushHud();
  }

  private payPowerUp(type: PowerUpType): void {
    const def = BALANCE.powerUps[type];
    this.coins -= def.cost;
    this.cooldowns[type] = def.cooldown;
  }

  /** A tap or click on the battlefield, in field coordinates. */
  tap(x: number, y: number): void {
    if (this.result || this.paused) return;
    if (this.aiming === "meteor") {
      this.payPowerUp("meteor");
      this.aiming = null;
      this.projectiles.push({
        kind: "meteor",
        x: x + 220,
        y: y - 620,
        tx: x,
        ty: y,
        target: null,
        speed: BALANCE.projectileSpeed.meteor,
        damage: BALANCE.meteor.damage,
        damageKind: "magic",
        splash: BALANCE.meteor.radius,
        hitsAir: true,
        total: Math.hypot(220, 620),
        done: false,
      });
    } else if (this.aiming === "reinforce") {
      let best: { path: Path; along: number; dist: number } | null = null;
      for (const path of this.paths) {
        const near = nearestOnPath(path, { x, y });
        if (!best || near.dist < best.dist) best = { path, ...near };
      }
      if (!best || best.dist > 60) {
        floatText(this, x, y - 10, "Tryk på vejen", "#ffffff", 16);
      } else {
        this.payPowerUp("reinforce");
        this.aiming = null;
        for (const offset of [-13, 13]) {
          const pos = pointAt(best.path, Math.max(0, Math.min(best.path.length, best.along + offset)));
          this.soldiers.push({
            id: this.nextId(),
            x: pos.x,
            y: pos.y,
            hp: BALANCE.soldier.hp,
            maxHp: BALANCE.soldier.hp,
            timer: BALANCE.soldier.time,
          });
        }
        burst(this, x, y, "#bcd7ff", 12, 80, 3);
        this.sfx("build");
      }
    } else {
      const tower = this.towers.find((t) => Math.hypot(t.x - x, t.y - 10 - y) < 30);
      const pad = this.pads.find((pd) => Math.hypot(pd.x - x, pd.y - y) < 30);
      if (tower) {
        this.selection = this.towerSelection(tower);
      } else if (pad?.locked) {
        this.selection = null;
        this.bonusPad = pad.id;
      } else if (pad && pad.towerId === null) {
        this.selection = { kind: "pad", padId: pad.id, x: pad.x, y: pad.y };
      } else {
        this.selection = null;
      }
    }
    this.pushHud();
  }

  private towerSelection(t: Tower): Selection {
    return {
      kind: "tower",
      towerId: t.id,
      x: t.x,
      y: t.y,
      type: t.type,
      level: t.level,
      upgradeCost: upgradeCost(t),
      sellValue: sellValue(t),
      range: towerRange(this, t.type, t.level),
    };
  }

  clearSelection(): void {
    this.selection = null;
    this.aiming = null;
    this.pushHud();
  }

  setPaused(paused: boolean): void {
    if (this.result) return;
    this.paused = paused;
    this.pushHud();
  }

  setSpeed(speed: GameSpeed): void {
    if (this.result || !GAME_SPEEDS.includes(speed)) return;
    this.speed = speed;
    this.pushHud();
  }

  // ------------------------------------------------------------ HUD
  hud(): HudState {
    const canCall = !this.result && !this.spawning && this.hasMoreWaves;
    return {
      coins: this.coins,
      lives: this.lives,
      wave: this.waveIndex + 1,
      totalWaves: this.totalWaves,
      canCallWave: canCall,
      callBonus: canCall ? this.callBonus() : 0,
      countdown: canCall && Number.isFinite(this.countdown) ? Math.ceil(this.countdown) : null,
      streak: this.streak,
      multiplier: streakMultiplier(this.streak),
      paused: this.paused,
      speed: this.speed,
      assist: this.opts.adaptiveEnabled && this.mods.enemySpeed < 1,
      goldBoost: Math.ceil(this.goldTimer),
      cooldowns: {
        meteor: Math.ceil(this.cooldowns.meteor),
        freeze: Math.ceil(this.cooldowns.freeze),
        reinforce: Math.ceil(this.cooldowns.reinforce),
        gold: Math.ceil(this.cooldowns.gold),
      },
      aiming: this.aiming,
      selection: this.selection,
      bonusPad: this.bonusPad,
      tutorialStep: this.tutorialStep,
      result: this.result,
    };
  }

  private pushHud(): void {
    this.hudClock = 0;
    this.opts.onHud?.(this.hud());
  }
}
