import type { Game } from "./engine";
import type { Renderer } from "./render";

const STEP = 1 / 60;
const MAX_STEPS = 6;

/**
 * Runs the game outside React: a requestAnimationFrame loop that advances the
 * simulation in fixed 1/60 s steps and then draws. Returns a function that stops it.
 */
export function runLoop(game: Game, canvas: HTMLCanvasElement, renderer: Renderer): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  let raf = 0;
  let last = performance.now();
  let acc = 0;
  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    acc += Math.min(0.1, (now - last) / 1000) * game.speed;
    last = now;
    let steps = 0;
    const maxSteps = MAX_STEPS * game.speed;
    while (acc >= STEP && steps < maxSteps) {
      game.step(STEP);
      acc -= STEP;
      steps += 1;
    }
    if (steps === maxSteps) acc = 0;
    renderer.draw(ctx, game, canvas.width, canvas.height);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
