import { enemyStats, FIELD } from "./balance";
import { FLY_HEIGHT } from "./collisions";
import type { Game } from "./engine";
import type { Enemy, Soldier, Tower } from "./entities";
import type { Theme } from "./levels";
import { distToPolyline } from "./pathing";
import { mulberry32 } from "./rng";
import { isBoss, type Vec } from "./types";

type Ctx = CanvasRenderingContext2D;
const FONT = '"Baloo 2", "Nunito", system-ui, sans-serif';
const GRASS: Record<Theme, [string, string, string]> = {
  meadow: ["#9bdc63", "#74c247", "#5aa83a"],
  forest: ["#7cc763", "#55a548", "#3f8a3b"],
  swamp: ["#9dbd84", "#77a06f", "#5f8a5f"],
  mountain: ["#b3cf93", "#8db07c", "#74986b"],
};

function circle(c: Ctx, x: number, y: number, r: number, fill: string, stroke?: string): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 2;
    c.stroke();
  }
}

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

function poly(c: Ctx, pts: readonly number[], fill: string, stroke?: string): void {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i] ?? 0;
    const y = pts[i + 1] ?? 0;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 2;
    c.stroke();
  }
}

function line(c: Ctx, pts: readonly Vec[], width: number, color: string): void {
  c.lineJoin = "round";
  c.lineCap = "round";
  c.lineWidth = width;
  c.strokeStyle = color;
  c.beginPath();
  pts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
  c.stroke();
}

function bar(c: Ctx, x: number, y: number, w: number, ratio: number, color: string): void {
  c.fillStyle = "rgba(40,25,15,0.75)";
  c.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
  c.fillStyle = color;
  c.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, ratio)), 4);
}

function eyes(c: Ctx, x: number, y: number, gap: number, r: number, color = "#ffffff"): void {
  circle(c, x - gap, y, r, color);
  circle(c, x + gap, y, r, color);
  circle(c, x - gap + 0.8, y, r * 0.5, "#1c1c1c");
  circle(c, x + gap + 0.8, y, r * 0.5, "#1c1c1c");
}

/** Draws the whole battlefield. The static background is painted once and reused. */
export class Renderer {
  private bg: HTMLCanvasElement | null = null;
  private bgLevel = -1;

  draw(c: Ctx, game: Game, width: number, height: number): void {
    const scale = Math.min(width / FIELD.w, height / FIELD.h);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, FIELD.w, FIELD.h);
    if (!this.bg || this.bgLevel !== game.level.id) {
      this.bg = this.buildBackground(game);
      this.bgLevel = game.level.id;
    }
    c.drawImage(this.bg, 0, 0, FIELD.w, FIELD.h);

    this.drawBridge(c, game);
    this.drawPads(c, game);

    const sel = game.selection;
    if (sel?.kind === "tower") {
      c.beginPath();
      c.arc(sel.x, sel.y, sel.range, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,255,255,0.16)";
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.8)";
      c.lineWidth = 2;
      c.setLineDash([8, 6]);
      c.stroke();
      c.setLineDash([]);
    }

    const ground: { y: number; draw: () => void }[] = [];
    for (const t of game.towers) ground.push({ y: t.y, draw: () => drawTower(c, t, game.time) });
    for (const s of game.soldiers) ground.push({ y: s.y, draw: () => drawSoldier(c, s) });
    for (const e of game.enemies) {
      if (!e.flying) ground.push({ y: e.y, draw: () => drawEnemy(c, e, game.freezeTimer > 0) });
    }
    ground.sort((a, b) => a.y - b.y).forEach((g) => g.draw());

    this.drawProjectiles(c, game);
    for (const e of game.enemies) if (e.flying) drawEnemy(c, e, game.freezeTimer > 0);
    this.drawParticles(c, game);
    this.drawWeather(c, game);

    if (game.freezeTimer > 0) {
      c.fillStyle = "rgba(170,225,255,0.22)";
      c.fillRect(0, 0, FIELD.w, FIELD.h);
    }
    if (game.goldTimer > 0) {
      c.strokeStyle = "rgba(255,210,60,0.75)";
      c.lineWidth = 8;
      c.strokeRect(4, 4, FIELD.w - 8, FIELD.h - 8);
    }
    if (game.aiming) {
      c.fillStyle = "rgba(30,20,10,0.6)";
      c.fillRect(FIELD.w / 2 - 190, FIELD.h - 46, 380, 34);
      c.font = `700 18px ${FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#ffffff";
      c.fillText(game.aiming === "meteor" ? "Tryk dér, hvor meteoren skal ramme" : "Tryk på vejen for at sætte soldater", FIELD.w / 2, FIELD.h - 29);
    }
  }

  private buildBackground(game: Game): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    const S = 2;
    canvas.width = FIELD.w * S;
    canvas.height = FIELD.h * S;
    const c = canvas.getContext("2d");
    if (!c) return canvas;
    c.scale(S, S);
    const rng = mulberry32(game.level.id * 977 + 13);
    const [light, mid, dark] = GRASS[game.level.theme];
    const grad = c.createLinearGradient(0, 0, 0, FIELD.h);
    grad.addColorStop(0, light);
    grad.addColorStop(1, mid);
    c.fillStyle = grad;
    c.fillRect(0, 0, FIELD.w, FIELD.h);
    for (let i = 0; i < 70; i++) {
      c.globalAlpha = 0.25;
      ellipse(c, rng() * FIELD.w, rng() * FIELD.h, 20 + rng() * 40, 8 + rng() * 14, i % 2 ? dark : light);
    }
    c.globalAlpha = 1;
    const sun = c.createRadialGradient(120, 60, 20, 120, 60, 520);
    sun.addColorStop(0, "rgba(255,250,200,0.3)");
    sun.addColorStop(1, "rgba(255,250,200,0)");
    c.fillStyle = sun;
    c.fillRect(0, 0, FIELD.w, FIELD.h);

    const river = game.level.mechanics.river;
    if (river) {
      line(c, river.points, river.width + 14, "#6f9a55");
      line(c, river.points, river.width + 8, "#3f8fc4");
      line(c, river.points, river.width, "#5fb8ea");
      line(c, river.points, river.width * 0.45, "#8fd4f5");
      c.setLineDash([14, 30]);
      line(c, river.points, 2, "rgba(255,255,255,0.6)");
      c.setLineDash([]);
    }

    const paths = game.paths.map((p) => p.points);
    for (const pts of paths) line(c, pts, 60, "rgba(60,90,30,0.35)");
    for (const pts of paths) line(c, pts, 52, "#7a5230");
    for (const pts of paths) line(c, pts, 44, "#d9ab6e");
    for (const pts of paths) line(c, pts, 26, "#e6c088");
    for (let i = 0; i < 620; i++) {
      const p = { x: rng() * FIELD.w, y: rng() * FIELD.h };
      if (paths.every((pts) => distToPolyline(p, pts) > 19)) continue;
      ellipse(c, p.x, p.y, 1.5 + rng() * 2.5, 1 + rng() * 1.5, i % 2 ? "rgba(122,82,48,0.4)" : "rgba(255,244,214,0.6)");
    }
    if (river) {
      // Shallow ford where a path crosses the river.
      c.globalAlpha = 0.45;
      line(c, river.points, river.width * 0.8, "#6fc0ee");
      c.globalAlpha = 1;
    }

    const clear = (p: Vec, pathGap: number): boolean =>
      paths.every((pts) => distToPolyline(p, pts) > pathGap) &&
      game.pads.every((pad) => Math.hypot(pad.x - p.x, pad.y - p.y) > 52) &&
      (!river || distToPolyline(p, river.points) > river.width / 2 + 16);

    for (let i = 0; i < 160; i++) {
      const p = { x: rng() * FIELD.w, y: rng() * FIELD.h };
      if (!clear(p, 30)) continue;
      if (i % 4 === 0) {
        circle(c, p.x, p.y, 3, ["#ffffff", "#ffd84a", "#ff9ac0", "#c9a6ff"][i % 3 + (i % 2)] ?? "#ffffff");
        circle(c, p.x, p.y, 1.2, "#f2a900");
      } else {
        c.strokeStyle = dark;
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(p.x - 3, p.y);
        c.lineTo(p.x - 4, p.y - 6);
        c.moveTo(p.x, p.y);
        c.lineTo(p.x, p.y - 8);
        c.moveTo(p.x + 3, p.y);
        c.lineTo(p.x + 4, p.y - 6);
        c.stroke();
      }
    }
    for (let i = 0; i < 46; i++) {
      const p = { x: 16 + rng() * (FIELD.w - 32), y: 20 + rng() * (FIELD.h - 36) };
      if (!clear(p, 40)) continue;
      ellipse(c, p.x, p.y + 5, 12, 4, "rgba(0,0,0,0.18)");
      if (i % 2) {
        poly(c, [p.x - 11, p.y + 5, p.x - 8, p.y - 5, p.x + 2, p.y - 9, p.x + 11, p.y - 2, p.x + 10, p.y + 5], "#a7adb3", "#6a7077");
        poly(c, [p.x - 6, p.y - 3, p.x + 1, p.y - 7, p.x + 3, p.y - 2], "#cfd4d8");
      } else {
        circle(c, p.x - 6, p.y, 7, dark);
        circle(c, p.x + 6, p.y, 7, dark);
        circle(c, p.x, p.y - 4, 8, "#5fbf52");
        circle(c, p.x - 3, p.y - 6, 1.6, "#ff6b8a");
        circle(c, p.x + 4, p.y - 2, 1.6, "#ff6b8a");
      }
    }
    const pines = game.level.theme === "mountain" || game.level.theme === "forest";
    const trees: Vec[] = [];
    for (let i = 0; i < 90 && trees.length < 26; i++) {
      const p = { x: 20 + rng() * (FIELD.w - 40), y: 30 + rng() * (FIELD.h - 50) };
      if (clear(p, 62) && trees.every((t) => Math.hypot(t.x - p.x, t.y - p.y) > 34)) trees.push(p);
    }
    trees.sort((a, b) => a.y - b.y);
    trees.forEach((t, i) => {
      ellipse(c, t.x + 4, t.y + 7, 18, 6, "rgba(0,0,0,0.2)");
      c.fillStyle = "#6b4526";
      c.fillRect(t.x - 3, t.y - 8, 6, 15);
      c.fillStyle = "#8b5e34";
      c.fillRect(t.x - 3, t.y - 8, 2.5, 15);
      if (pines && i % 3 !== 0) {
        poly(c, [t.x - 16, t.y - 4, t.x + 16, t.y - 4, t.x, t.y - 26], "#2f7d46", "#1f5a31");
        poly(c, [t.x - 13, t.y - 17, t.x + 13, t.y - 17, t.x, t.y - 37], "#3c9655", "#1f5a31");
        poly(c, [t.x - 9, t.y - 29, t.x + 9, t.y - 29, t.x, t.y - 47], "#52b36a", "#1f5a31");
      } else {
        circle(c, t.x, t.y - 13, 15, "#2f7d3a");
        circle(c, t.x - 9, t.y - 18, 11, "#3f9a45", "#2a6b33");
        circle(c, t.x + 9, t.y - 18, 11, "#3f9a45", "#2a6b33");
        circle(c, t.x, t.y - 27, 13, "#57b85a", "#2a6b33");
        circle(c, t.x, t.y - 19, 10, "#57b85a");
        circle(c, t.x - 4, t.y - 31, 5, "#86d97e");
      }
    });

    // Spawn portals and the exit gate where the paths meet the map edge.
    const edge = (p: Vec): Vec => ({ x: Math.max(20, Math.min(FIELD.w - 20, p.x)), y: Math.max(22, Math.min(FIELD.h - 22, p.y)) });
    const seen = new Set<string>();
    for (const pts of game.level.paths) {
      const first = pts[0];
      const last = pts[pts.length - 1];
      if (first) {
        const s = edge(first);
        const key = `s${s.x},${s.y}`;
        if (!seen.has(key)) {
          seen.add(key);
          circle(c, s.x, s.y, 22, "#3a2350", "#8e5bd0");
          circle(c, s.x, s.y, 12, "#6b3fa0");
        }
      }
      if (last) {
        const e = edge(last);
        const key = `e${e.x},${e.y}`;
        if (!seen.has(key)) {
          seen.add(key);
          c.fillStyle = "#9aa3ad";
          c.fillRect(e.x - 14, e.y - 34, 28, 14);
          c.fillStyle = "#6f7780";
          c.fillRect(e.x - 18, e.y - 40, 8, 10);
          c.fillRect(e.x + 10, e.y - 40, 8, 10);
          c.fillStyle = "#5a4030";
          c.fillRect(e.x - 1, e.y - 62, 2, 24);
          poly(c, [e.x + 1, e.y - 62, e.x + 18, e.y - 56, e.x + 1, e.y - 50], "#3b82f6");
        }
      }
    }
    const vig = c.createRadialGradient(FIELD.w / 2, FIELD.h / 2, FIELD.h * 0.45, FIELD.w / 2, FIELD.h / 2, FIELD.w * 0.72);
    vig.addColorStop(0, "rgba(20,40,10,0)");
    vig.addColorStop(1, "rgba(20,40,10,0.4)");
    c.fillStyle = vig;
    c.fillRect(0, 0, FIELD.w, FIELD.h);
    return canvas;
  }

  private drawBridge(c: Ctx, game: Game): void {
    const b = game.level.mechanics.bridge;
    if (!b) return;
    c.save();
    c.translate(b.x, b.y);
    if (!b.vertical) c.rotate(Math.PI / 2);
    if (game.bridgeCollapsed) {
      c.fillStyle = "#7a5230";
      c.fillRect(-26, -34, 52, 10);
      c.fillRect(-26, 24, 52, 10);
      c.fillStyle = "rgba(255,255,255,0.5)";
      for (let i = 0; i < 4; i++) c.fillRect(-20 + i * 12, -6 + Math.sin(game.time * 3 + i) * 4, 8, 3);
    } else {
      c.fillStyle = "#8b5e34";
      c.fillRect(-27, -34, 54, 68);
      c.fillStyle = "#b98550";
      for (let y = -32; y < 32; y += 9) c.fillRect(-24, y, 48, 7);
      c.fillStyle = "#5c3b1e";
      c.fillRect(-30, -36, 5, 72);
      c.fillRect(25, -36, 5, 72);
    }
    c.restore();
  }

  private drawPads(c: Ctx, game: Game): void {
    for (const pad of game.pads) {
      if (pad.towerId !== null) continue;
      const chosen =
        (game.selection?.kind === "pad" && game.selection.padId === pad.id) || game.bonusPad === pad.id;
      ellipse(c, pad.x, pad.y + 4, 27, 17, "rgba(0,0,0,0.2)");
      ellipse(c, pad.x, pad.y, 26, 16, pad.locked ? "#8a8f98" : "#cfc4ad");
      ellipse(c, pad.x, pad.y - 2, 21, 12, pad.locked ? "#6f747d" : "#e9dfc8");
      if (chosen) {
        c.strokeStyle = "#ffffff";
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(pad.x, pad.y, 29, 19, 0, 0, Math.PI * 2);
        c.stroke();
      }
      if (pad.locked) {
        c.strokeStyle = "#f2c230";
        c.lineWidth = 3;
        c.beginPath();
        c.arc(pad.x, pad.y - 9, 5, Math.PI, 0);
        c.stroke();
        c.fillStyle = "#f2c230";
        c.fillRect(pad.x - 8, pad.y - 9, 16, 12);
        circle(c, pad.x, pad.y - 3, 2, "#6b4a12");
      } else {
        const pulse = 0.55 + Math.sin(game.time * 3 + pad.id) * 0.2;
        c.fillStyle = `rgba(122,82,48,${pulse})`;
        c.fillRect(pad.x - 8, pad.y - 4, 16, 4);
        c.fillRect(pad.x - 2, pad.y - 10, 4, 16);
      }
    }
  }

  private drawProjectiles(c: Ctx, game: Game): void {
    for (const p of game.projectiles) {
      const d = Math.hypot(p.tx - p.x, p.ty - p.y);
      const angle = Math.atan2(p.ty - p.y, p.tx - p.x);
      if (p.kind === "arrow") {
        c.strokeStyle = "#5c3b1e";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(p.x - Math.cos(angle) * 10, p.y - Math.sin(angle) * 10);
        c.lineTo(p.x, p.y);
        c.stroke();
        circle(c, p.x, p.y, 2, "#d9d9d9");
      } else if (p.kind === "ball") {
        const lift = Math.sin(Math.PI * Math.max(0, Math.min(1, 1 - d / p.total))) * 42;
        ellipse(c, p.x, p.y + 4, 5, 2.5, "rgba(0,0,0,0.25)");
        circle(c, p.x, p.y - lift, 5.5, "#2e3138", "#111111");
      } else if (p.kind === "bolt") {
        circle(c, p.x, p.y, 8, "rgba(233,121,249,0.35)");
        circle(c, p.x, p.y, 4.5, "#f5c2ff");
      } else {
        for (let i = 1; i <= 5; i++) {
          circle(c, p.x - Math.cos(angle) * i * 12, p.y - Math.sin(angle) * i * 12, 13 - i * 2, `rgba(255,${150 - i * 20},30,${0.6 - i * 0.1})`);
        }
        circle(c, p.x, p.y, 14, "#ff7a1a", "#b63a00");
        circle(c, p.x - 3, p.y - 3, 6, "#ffd27a");
      }
    }
  }

  private drawParticles(c: Ctx, game: Game): void {
    for (const p of game.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      c.globalAlpha = a;
      if (p.kind === "dot") {
        circle(c, p.x, p.y, p.size, p.color);
      } else if (p.kind === "ring") {
        c.strokeStyle = p.color;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(p.x, p.y, p.size * (1 - a * 0.7), 0, Math.PI * 2);
        c.stroke();
      } else if (p.text) {
        c.font = `800 ${p.size}px ${FONT}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineWidth = 4;
        c.strokeStyle = "rgba(50,30,10,0.85)";
        c.strokeText(p.text, p.x, p.y);
        c.fillStyle = p.color;
        c.fillText(p.text, p.x, p.y);
      }
    }
    c.globalAlpha = 1;
  }

  private drawWeather(c: Ctx, game: Game): void {
    const { fog, wind } = game.level.mechanics;
    if (wind) {
      c.strokeStyle = "rgba(255,255,255,0.35)";
      c.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const x = ((game.time * 150 + i * 137) % (FIELD.w + 120)) - 60;
        const y = 40 + ((i * 71) % (FIELD.h - 80));
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 46, y + 4);
        c.stroke();
      }
    }
    if (fog) {
      c.fillStyle = "rgba(225,232,236,0.2)";
      c.fillRect(0, 0, FIELD.w, FIELD.h);
      for (let i = 0; i < 7; i++) {
        const x = ((game.time * 9 + i * 170) % (FIELD.w + 300)) - 150;
        const y = 70 + ((i * 97) % (FIELD.h - 120));
        const g = c.createRadialGradient(x, y, 10, x, y, 150);
        g.addColorStop(0, "rgba(240,244,246,0.4)");
        g.addColorStop(1, "rgba(240,244,246,0)");
        c.fillStyle = g;
        c.fillRect(x - 150, y - 150, 300, 300);
      }
    }
  }
}

function drawTower(c: Ctx, t: Tower, time: number): void {
  const { x, y } = t;
  const grow = t.level * 2;
  ellipse(c, x + 3, y + 9, 29, 13, "rgba(0,0,0,0.25)");
  ellipse(c, x, y + 8, 25, 11, "#857f70");
  ellipse(c, x, y + 5, 25, 11, "#cbc4b1");
  if (t.type === "archer") {
    poly(c, [x - 14 - grow, y + 8, x + 14 + grow, y + 8, x + 11, y - 26, x - 11, y - 26], "#b9824a", "#6e4623");
    poly(c, [x - 13 - grow, y + 7, x - 6, y + 7, x - 5, y - 25, x - 10, y - 25], "rgba(255,255,255,0.2)");
    c.fillStyle = "#4a2f17";
    c.beginPath();
    c.arc(x, y + 1, 5, Math.PI, 0);
    c.fill();
    c.fillRect(x - 5, y + 1, 10, 7);
    const tip = y - 54 - grow * 2;
    c.fillRect(x - 1, tip - 13, 2, 14);
    poly(c, [x + 1, tip - 13, x + 13, tip - 9 + Math.sin(time * 4 + t.id) * 1.5, x + 1, tip - 5], "#ffd84a", "#8a6200");
    c.fillStyle = "#8b5e34";
    c.fillRect(x - 15 - grow, y - 32, 30 + grow * 2, 8);
    poly(c, [x - 19 - grow, y - 32, x + 19 + grow, y - 32, x, y - 54 - grow * 2], t.level === 2 ? "#d64545" : "#3fa34d", "#2b6b33");
    c.save();
    c.translate(x, y - 22);
    c.rotate(t.angle);
    c.strokeStyle = "#4a2f17";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(4 - t.recoil * 3, 0, 9, -1.2, 1.2);
    c.stroke();
    c.restore();
  } else if (t.type === "cannon") {
    circle(c, x, y - 6, 19 + grow, "#9aa3ad", "#5d656e");
    circle(c, x, y - 6, 12 + grow, "#7c8690");
    for (let i = 0; i < 6; i++) {
      circle(c, x + Math.cos(i * 1.047) * (15.5 + grow), y - 6 + Math.sin(i * 1.047) * (15.5 + grow), 1.8, "#4f565e");
    }
    c.save();
    c.translate(x, y - 12);
    c.rotate(t.angle);
    c.fillStyle = "#2f333a";
    c.fillRect(-6 - t.recoil * 5, -6 - t.level, 30 + grow * 2, 12 + t.level * 2);
    c.fillStyle = "#15171b";
    c.fillRect(22 + grow * 2 - t.recoil * 5, -8 - t.level, 5, 16 + t.level * 2);
    c.restore();
    circle(c, x, y - 12, 7, "#4a505a");
  } else if (t.type === "mage") {
    poly(c, [x - 14 - grow, y + 8, x + 14 + grow, y + 8, x + 9, y - 28, x - 9, y - 28], "#8b5cf6", "#4c2a9c");
    poly(c, [x - 13 - grow, y + 7, x - 6, y + 7, x - 4, y - 27, x - 8, y - 27], "rgba(255,255,255,0.22)");
    poly(c, [x - 16, y - 28, x + 16, y - 28, x, y - 52 - grow * 2], "#5b34c4", "#3a1f85");
    circle(c, x - 5, y - 34, 1.8, "#fde68a");
    circle(c, x + 4, y - 40, 1.4, "#fde68a");
    const glow = 6 + Math.sin(time * 5) * 1.5 + t.recoil * 3;
    circle(c, x, y - 58 - grow * 2, glow + 5, "rgba(233,121,249,0.35)");
    circle(c, x, y - 58 - grow * 2, glow, "#f0abfc", "#c026d3");
    c.fillStyle = "#fde68a";
    c.fillRect(x - 4, y - 14, 8, 10);
  } else if (t.type === "crossbow") {
    poly(c, [x - 12 - grow, y + 8, x + 12 + grow, y + 8, x + 9, y - 20, x - 9, y - 20], "#6b7280", "#374151");
    poly(c, [x - 11 - grow, y + 7, x - 5, y + 7, x - 4, y - 19, x - 8, y - 19], "rgba(255,255,255,0.2)");
    c.fillStyle = "#8b5e34";
    c.fillRect(x - 14 - grow, y - 26, 28 + grow * 2, 7);
    c.save();
    c.translate(x, y - 30);
    c.rotate(t.angle);
    c.fillStyle = "#5a3a1c";
    c.fillRect(-10 - t.recoil * 4, -3, 30 + grow * 2, 6);
    c.strokeStyle = "#d64545";
    c.lineWidth = 4 + t.level;
    c.beginPath();
    c.arc(4 - t.recoil * 4, 0, 16 + grow, -1.25, 1.25);
    c.stroke();
    c.fillStyle = "#e5e7eb";
    c.fillRect(18 + grow * 2 - t.recoil * 4, -1.5, 9, 3);
    c.restore();
  } else if (t.type === "storm") {
    poly(c, [x - 13 - grow, y + 8, x + 13 + grow, y + 8, x + 7, y - 34, x - 7, y - 34], "#3b4a7a", "#1f2a4d");
    poly(c, [x - 12 - grow, y + 7, x - 6, y + 7, x - 3, y - 33, x - 6, y - 33], "rgba(255,255,255,0.2)");
    c.fillStyle = "#facc15";
    c.fillRect(x - 10 - grow, y - 12, 20 + grow * 2, 4);
    c.fillRect(x - 8, y - 26, 16, 4);
    c.fillStyle = "#9aa3ad";
    c.fillRect(x - 1.5, y - 52 - grow * 2, 3, 20 + grow * 2);
    const spark = 5 + Math.sin(time * 9 + t.id) * 1.5 + t.recoil * 5;
    circle(c, x, y - 54 - grow * 2, spark + 5, "rgba(250,204,21,0.35)");
    circle(c, x, y - 54 - grow * 2, spark, "#fef08a", "#ca8a04");
    poly(c, [x + 2, y - 30, x - 5, y - 18, x, y - 18, x - 3, y - 6, x + 6, y - 21, x + 1, y - 21], "#fde047", "#a16207");
  } else {
    ellipse(c, x, y, 20 + grow, 10, "#d6f3ff");
    poly(c, [x, y - 50 - grow * 3, x + 12 + grow, y - 16, x, y + 4, x - 12 - grow, y - 16], "#8fdcff", "#3a9fd6");
    poly(c, [x, y - 50 - grow * 3, x + 4, y - 16, x, y + 4], "#d9f5ff");
    if (t.level >= 1) poly(c, [x - 20, y - 20, x - 12, y - 2, x - 24, y + 2], "#a9e6ff", "#3a9fd6");
    if (t.level >= 2) poly(c, [x + 20, y - 20, x + 12, y - 2, x + 24, y + 2], "#a9e6ff", "#3a9fd6");
    if (t.recoil > 0) circle(c, x, y - 22, 16 + (1 - t.recoil) * 10, `rgba(255,255,255,${t.recoil * 0.4})`);
  }
  for (let i = 0; i <= t.level; i++) circle(c, x - t.level * 5 + i * 10, y + 14, 3.2, "#ffd84a", "#8a6200");
}

function drawSoldier(c: Ctx, s: Soldier): void {
  ellipse(c, s.x, s.y + 8, 9, 4, "rgba(0,0,0,0.25)");
  circle(c, s.x, s.y, 9, "#3b82f6", "#1e3a8a");
  circle(c, s.x, s.y - 9, 6, "#cbd5e1", "#64748b");
  c.strokeStyle = "#e5e7eb";
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(s.x + 8, s.y + 2);
  c.lineTo(s.x + 15, s.y - 10);
  c.stroke();
  if (s.hp < s.maxHp) bar(c, s.x, s.y - 22, 20, s.hp / s.maxHp, "#60a5fa");
}

function crown(c: Ctx, r: number): void {
  poly(c, [-r * 0.5, -r + 2, -r * 0.5, -r - 11, -r * 0.25, -r - 4, 0, -r - 13, r * 0.25, -r - 4, r * 0.5, -r - 11, r * 0.5, -r + 2], "#ffd84a", "#8a6200");
}

function drawGoblin(c: Ctx, r: number, skin: string, dark: string): void {
  poly(c, [-r, -4, -r - 7, -11, -r + 4, -9], skin, dark);
  poly(c, [r, -4, r + 7, -11, r - 4, -9], skin, dark);
  circle(c, 0, 0, r - 1, skin, dark);
  eyes(c, 1, -2, r * 0.36, r * 0.24);
  c.strokeStyle = dark;
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(1, r * 0.2, r * 0.36, 0.2, Math.PI - 0.2);
  c.stroke();
}

/** Drawn for a radius of 11; scale the context for bigger wolves. */
function drawWolf(c: Ctx, bob: number, body: string, head: string, dark: string, eye: string): void {
  c.strokeStyle = dark;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-11, -2);
  c.lineTo(-18, -8 + bob);
  c.stroke();
  ellipse(c, -2, 1, 13, 7.5, body);
  circle(c, 10, -4, 7, head, dark);
  poly(c, [6, -9, 8, -17, 11, -9], dark);
  poly(c, [11, -9, 14, -16, 15, -8], dark);
  circle(c, 12, -5, 1.6, eye);
  circle(c, 17, -2, 1.5, "#222222");
}

function drawOrc(c: Ctx, r: number, skin: string, dark: string, eye = "#ffe9a8"): void {
  circle(c, 0, 0, r, skin, dark);
  ellipse(c, -r + 3, -2, r * 0.4, r * 0.27, "#8b5e34");
  ellipse(c, r - 3, -2, r * 0.4, r * 0.27, "#8b5e34");
  eyes(c, 1, -r * 0.27, r * 0.33, r * 0.2, eye);
  poly(c, [-r * 0.33, r * 0.27, -r * 0.2, r * 0.67, -r * 0.07, r * 0.27], "#ffffff");
  poly(c, [r * 0.2, r * 0.27, r * 0.33, r * 0.67, r * 0.47, r * 0.27], "#ffffff");
}

function drawKnight(c: Ctx, r: number, metal: string, dark: string, plume: string, shield: string, visor: string): void {
  circle(c, 0, 0, r, metal, dark);
  c.fillStyle = visor;
  c.fillRect(-2, -r * 0.4, r, r * 0.27);
  poly(c, [-2, -r, 2, -r - r * 0.7, 6, -r], plume);
  poly(c, [r - 4, -2, r + 5, -2, r + 5, 7, r, 11, r - 4, 7], shield, dark);
}

/** Drawn for a radius of 12; scale the context for bigger flyers. */
function drawBat(c: Ctx, flap: number, wing: string, body: string, dark: string, eye: string): void {
  poly(c, [-3, 0, -20, -10 * flap - 6, -14, 6], wing, dark);
  poly(c, [3, 0, 20, -10 * flap - 6, 14, 6], wing, dark);
  circle(c, 0, 0, 8, body, dark);
  poly(c, [-6, -6, -4, -13, -1, -7], dark);
  poly(c, [1, -7, 4, -13, 6, -6], dark);
  eyes(c, 0.5, -1, 3, 2, eye);
}

const FOUR_LEGGED: readonly Enemy["type"][] = ["wolf", "alpha"];
const NO_SHINE: readonly Enemy["type"][] = ["wolf", "alpha", "flyer", "harpy", "dragon", "golem"];

function drawEnemy(c: Ctx, e: Enemy, frozen: boolean): void {
  const lift = e.flying ? FLY_HEIGHT : 0;
  const bob = e.blocked || frozen ? 0 : Math.sin(e.phase * 10) * 1.5;
  const boss = isBoss(e.type);
  ellipse(c, e.x, e.y + e.radius * 0.7, e.radius * 0.9, e.radius * 0.4, "rgba(0,0,0,0.25)");
  c.save();
  c.translate(e.x, e.y - lift + bob);
  c.scale(e.facing, 1);
  const r = e.radius;
  if (!e.flying) {
    const step = e.blocked || frozen ? 0 : Math.sin(e.phase * 10) * 3;
    const four = FOUR_LEGGED.includes(e.type);
    const fx = four ? r * 0.64 : r * 0.42;
    const fy = four ? r * 0.73 : r - 1;
    ellipse(c, -fx + step, fy, r * 0.32, 3, "#3a2a1c");
    ellipse(c, fx - step, fy, r * 0.32, 3, "#3a2a1c");
  }
  const flap = frozen ? 0.2 : Math.sin(e.phase * 14) * 0.7;
  switch (e.type) {
    case "goblin":
      drawGoblin(c, r, "#7fd35a", "#3c7d27");
      break;
    case "chief":
      drawGoblin(c, r, "#a6e04a", "#4d7d1c");
      crown(c, r);
      // club
      c.strokeStyle = "#6b4423";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(r - 2, 6);
      c.lineTo(r + 12, -12);
      c.stroke();
      circle(c, r + 13, -14, 6, "#8b5e34", "#4a2e14");
      break;
    case "wolf":
      drawWolf(c, bob, "#8b8fa3", "#a3a7ba", "#5c6072", "#ffe14a");
      break;
    case "alpha":
      c.save();
      c.scale(r / 11, r / 11);
      drawWolf(c, bob, "#3f4254", "#565a70", "#1f2130", "#ff4a4a");
      poly(c, [-10, -6, -6, -13, -2, -6, 2, -12, 5, -6], "#e8e8f0");
      c.restore();
      break;
    case "orc":
      drawOrc(c, r, "#4d8f3a", "#2c5a20");
      break;
    case "warlord":
      drawOrc(c, r, "#3f7a55", "#1f4a30");
      // horned helmet
      poly(c, [-r + 2, -r * 0.45, 0, -r - 5, r - 2, -r * 0.45], "#7b8794", "#3e4852");
      poly(c, [-r + 4, -r * 0.6, -r - 8, -r - 10, -r + 10, -r * 0.8], "#f5e6c8", "#8a7550");
      poly(c, [r - 4, -r * 0.6, r + 8, -r - 10, r - 10, -r * 0.8], "#f5e6c8", "#8a7550");
      break;
    case "berserker":
      drawOrc(c, r, "#d2553f", "#7a2416", "#ffffff");
      // war paint and two axes
      c.fillStyle = "#2a2f38";
      c.fillRect(-r * 0.6, -r * 0.62, r * 1.2, 3);
      for (const side of [-1, 1]) {
        c.strokeStyle = "#6b4423";
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(side * (r - 2), 8);
        c.lineTo(side * (r + 9), -14);
        c.stroke();
        poly(c, [side * (r + 4), -16, side * (r + 18), -20, side * (r + 15), -6], "#d5dbe3", "#6b7480");
      }
      break;
    case "knight":
      drawKnight(c, r, "#c5ccd6", "#6b7480", "#e23d3d", "#3b82f6", "#2a2f38");
      break;
    case "blackknight":
      drawKnight(c, r, "#3a3f4b", "#12141a", "#a855f7", "#7c1d1d", "#ff4a4a");
      // sword
      c.strokeStyle = "#d5dbe3";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-r + 2, 6);
      c.lineTo(-r - 12, -16);
      c.stroke();
      break;
    case "flyer":
      drawBat(c, flap, "#7c4bc0", "#9a6be0", "#4a2a80", "#ffe14a");
      break;
    case "harpy":
      c.save();
      c.scale(r / 12, r / 12);
      drawBat(c, flap, "#3fb8c9", "#f3d9b1", "#1f6f7d", "#222222");
      // feather crest and beak
      poly(c, [-3, -8, 0, -19, 3, -8], "#ff7ab6", "#a83a72");
      poly(c, [6, 0, 13, 2, 6, 4], "#ffb347", "#8a5a00");
      c.restore();
      break;
    case "dragon":
      c.save();
      c.scale(r / 14, r / 14);
      poly(c, [-4, -2, -34, -18 * flap - 14, -26, 0, -20, 10], "#e2562b", "#7a1f15");
      poly(c, [4, -2, 34, -18 * flap - 14, 26, 0, 20, 10], "#e2562b", "#7a1f15");
      poly(c, [-8, 8, -26, 16, -10, 2], "#c0392b", "#7a1f15");
      ellipse(c, 0, 2, 12, 9, "#c0392b");
      ellipse(c, 0, 5, 7, 5, "#ffd27a");
      circle(c, 10, -6, 8, "#d8472f", "#7a1f15");
      poly(c, [6, -12, 4, -22, 10, -13], "#f5e6c8", "#8a7550");
      poly(c, [11, -13, 13, -22, 15, -11], "#f5e6c8", "#8a7550");
      circle(c, 12, -7, 2, "#ffe14a");
      poly(c, [17, -5, 28, -3 + flap * 2, 17, 0], "#ffb347", "#e2562b");
      c.restore();
      break;
    case "swampbeast":
      circle(c, 0, 2, r, "#5d7f4a", "#2f4a26");
      ellipse(c, -r * 0.5, r * 0.5, r * 0.5, r * 0.35, "#4a6a3a");
      ellipse(c, r * 0.45, r * 0.45, r * 0.55, r * 0.35, "#4a6a3a");
      poly(c, [-r * 0.7, -r * 0.5, -r * 0.4, -r - 8, -r * 0.1, -r * 0.7], "#7fae5a", "#2f4a26");
      poly(c, [r * 0.1, -r * 0.75, r * 0.4, -r - 10, r * 0.7, -r * 0.5], "#7fae5a", "#2f4a26");
      eyes(c, -4, -6, 6, 4, "#f4ff7a");
      circle(c, 12, -2, 3.5, "#f4ff7a");
      circle(c, 12, -2, 1.5, "#222222");
      c.fillStyle = "#1f2d18";
      c.fillRect(-r * 0.45, r * 0.25, r * 0.9, 4);
      break;
    case "golem":
      poly(c, [-r, -r * 0.5, -r * 0.5, -r, r * 0.5, -r, r, -r * 0.5, r, r * 0.6, r * 0.5, r, -r * 0.5, r, -r, r * 0.6], "#9aa3ad", "#4b5560");
      poly(c, [-r * 0.9, -r * 0.4, -r * 0.45, -r * 0.9, 0, -r * 0.9, -r * 0.3, -r * 0.2], "rgba(255,255,255,0.25)");
      c.strokeStyle = "#4b5560";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-r * 0.2, -r);
      c.lineTo(r * 0.1, -r * 0.3);
      c.lineTo(-r * 0.3, r * 0.4);
      c.moveTo(r * 0.1, -r * 0.3);
      c.lineTo(r * 0.8, 0);
      c.stroke();
      eyes(c, 1, -r * 0.35, r * 0.35, r * 0.17, "#6ef2ff");
      c.fillStyle = "#2a2f38";
      c.fillRect(-r * 0.35, r * 0.25, r * 0.7, 4);
      break;
    case "boss":
      circle(c, 0, 0, r, "#c0392b", "#7a1f15");
      ellipse(c, 0, 8, r * 0.6, r * 0.45, "#e58a6f");
      poly(c, [-r + 4, -12, -r - 6, -30, -r + 14, -20], "#f5e6c8", "#8a7550");
      poly(c, [r - 4, -12, r + 6, -30, r - 14, -20], "#f5e6c8", "#8a7550");
      crown(c, r);
      eyes(c, 1, -6, 8, 4.5, "#ffe14a");
      poly(c, [-8, 6, -5, 14, -2, 6], "#ffffff");
      poly(c, [4, 6, 7, 14, 10, 6], "#ffffff");
      break;
  }
  if (!NO_SHINE.includes(e.type)) circle(c, -r * 0.38, -r * 0.45, r * 0.24, "rgba(255,255,255,0.28)");
  if (e.hitFlash > 0) circle(c, 0, 0, r + 1, "rgba(255,255,255,0.55)");
  if (frozen || e.slowTimer > 0) circle(c, 0, 0, r + 2, frozen ? "rgba(150,220,255,0.55)" : "rgba(150,220,255,0.3)");
  c.restore();
  if (boss) {
    // Bosses always show their name and a wide health bar.
    const top = e.y - lift - r - 26;
    bar(c, e.x, top, 64, e.hp / e.maxHp, e.armor > 0 ? "#9ecbff" : "#ff7a5a");
    c.font = `800 13px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.lineWidth = 3;
    c.strokeStyle = "rgba(40,24,8,0.85)";
    c.strokeText(enemyStats(e.type).name, e.x, top - 6);
    c.fillStyle = "#ffe9a8";
    c.fillText(enemyStats(e.type).name, e.x, top - 6);
  } else if (e.hp < e.maxHp) {
    bar(c, e.x, e.y - lift - r - 12, r * 2 + 6, e.hp / e.maxHp, e.armor > 0 ? "#9ecbff" : "#6ee05a");
  }
}
