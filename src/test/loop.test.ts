import { afterEach, describe, expect, it, vi } from "vitest";
import { GAME_SPEEDS } from "@/game/balance";
import { Game } from "@/game/engine";
import { LEVELS } from "@/game/levels";
import { runLoop } from "@/game/loop";
import type { Renderer } from "@/game/render";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("playback speed", () => {
  it.each(GAME_SPEEDS)("advances %s seconds per real second with fixed steps", (speed) => {
    const game = new Game({ level: LEVELS[0]!, adaptiveEnabled: false, tutorial: false });
    expect(game.hud().speed).toBe(1);
    game.setSpeed(speed);
    expect(game.hud().speed).toBe(speed);
    let frame: FrameRequestCallback = () => {};
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frame = callback; return 1; });
    const cancel = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancel);
    const canvas = { getContext: () => ({}), width: 960, height: 600 } as unknown as HTMLCanvasElement;
    const renderer = { draw: vi.fn() } as unknown as Renderer;
    const step = vi.spyOn(game, "step");
    const stop = runLoop(game, canvas, renderer);
    for (let i = 1; i <= 50; i++) frame(i * 20);
    expect(Math.abs(game.time - speed)).toBeLessThan(1 / 60 + 0.000001);
    expect(step.mock.calls.every(([dt]) => dt === 1 / 60)).toBe(true);
    expect(game.coins).toBe(100);
    game.setPaused(true);
    const pausedTime = game.time;
    for (let i = 51; i <= 60; i++) frame(i * 20);
    expect(game.time).toBe(pausedTime);
    game.setSpeed(1);
    game.setPaused(false);
    for (let i = 61; i <= 110; i++) frame(i * 20);
    expect(Math.abs(game.time - pausedTime - 1)).toBeLessThan(1 / 60 + 0.000001);
    stop();
    expect(cancel).toHaveBeenCalledWith(1);
  });
});