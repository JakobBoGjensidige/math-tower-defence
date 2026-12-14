import type { Particle, World } from "./entities";

const MAX_PARTICLES = 500;

function add(w: World, p: Particle): void {
  if (w.particles.length < MAX_PARTICLES) w.particles.push(p);
}

/** A puff of small dots flying outwards. */
export function burst(w: World, x: number, y: number, color: string, count: number, speed = 90, size = 3): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    const life = 0.35 + Math.random() * 0.35;
    add(w, {
      kind: "dot",
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 20,
      life,
      maxLife: life,
      color,
      size: size * (0.6 + Math.random() * 0.8),
      gravity: 160,
    });
  }
}

/** An expanding circle (explosions, frost pulses). */
export function ring(w: World, x: number, y: number, radius: number, color: string, life = 0.4): void {
  add(w, { kind: "ring", x, y, vx: 0, vy: 0, life, maxLife: life, color, size: radius, gravity: 0 });
}

/** Text that floats up and fades, e.g. "+12". */
export function floatText(w: World, x: number, y: number, text: string, color: string, size = 17): void {
  add(w, { kind: "text", x, y, vx: 0, vy: -34, life: 1.1, maxLife: 1.1, color, size, gravity: 0, text });
}

export function updateParticles(w: World, dt: number): void {
  for (const p of w.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (w.particles.some((p) => p.life <= 0)) w.particles = w.particles.filter((p) => p.life > 0);
}
