import type { Sfx } from "./types";

/** Tiny WebAudio sound effects. Nothing is created until the first sound plays. */
let ctx: AudioContext | null = null;
let muted = false;
const lastPlayed = new Map<Sfx, number>();

export function setMuted(value: boolean): void {
  muted = value;
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(ac: AudioContext, freq: number, to: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(ac: AudioContext, dur: number, vol: number): void {
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  const gain = ac.createGain();
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  gain.gain.value = vol;
  src.buffer = buffer;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
}

const MIN_GAP: Partial<Record<Sfx, number>> = { arrow: 90, cannon: 120, magic: 120, frost: 300, boom: 80, leak: 150 };

export function playSfx(name: Sfx): void {
  if (muted) return;
  const now = Date.now();
  if (now - (lastPlayed.get(name) ?? 0) < (MIN_GAP[name] ?? 0)) return;
  lastPlayed.set(name, now);
  const ac = audio();
  if (!ac) return;
  switch (name) {
    case "coin":
      tone(ac, 880, 1320, 0.09, "square", 0.05);
      tone(ac, 1320, 1760, 0.14, "square", 0.05, 0.08);
      break;
    case "wrong":
      tone(ac, 220, 140, 0.25, "sawtooth", 0.05);
      break;
    case "arrow":
      tone(ac, 900, 300, 0.06, "triangle", 0.03);
      break;
    case "cannon":
      tone(ac, 160, 50, 0.18, "sine", 0.12);
      break;
    case "magic":
      tone(ac, 500, 1200, 0.12, "sine", 0.04);
      break;
    case "frost":
      tone(ac, 1500, 700, 0.2, "sine", 0.025);
      break;
    case "boom":
      noise(ac, 0.3, 0.16);
      tone(ac, 110, 40, 0.3, "sine", 0.12);
      break;
    case "build":
      tone(ac, 300, 450, 0.08, "square", 0.04);
      tone(ac, 450, 600, 0.1, "square", 0.04, 0.08);
      break;
    case "sell":
      tone(ac, 700, 400, 0.15, "triangle", 0.05);
      break;
    case "leak":
      tone(ac, 300, 120, 0.3, "sawtooth", 0.06);
      break;
    case "wave":
      tone(ac, 196, 196, 0.2, "sawtooth", 0.05);
      tone(ac, 262, 262, 0.3, "sawtooth", 0.05, 0.2);
      break;
    case "unlock":
      tone(ac, 660, 990, 0.12, "triangle", 0.06);
      tone(ac, 990, 1320, 0.16, "triangle", 0.06, 0.1);
      break;
    case "freeze":
      tone(ac, 2000, 400, 0.5, "sine", 0.05);
      break;
    case "win":
      [523, 659, 784, 1047].forEach((f, i) => tone(ac, f, f, 0.2, "square", 0.05, i * 0.14));
      break;
    case "lose":
      [392, 330, 262, 196].forEach((f, i) => tone(ac, f, f, 0.25, "triangle", 0.06, i * 0.18));
      break;
  }
}
