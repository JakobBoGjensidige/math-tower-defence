import { useEffect, useRef, useState } from "react";

import { playSfx } from "@/game/audio";
import { BALANCE, GAME_SPEEDS, MAX_TOWER_LEVEL, towerLevelStats } from "@/game/balance";
import { Game, type HudState } from "@/game/engine";
import { ENDLESS_LEVEL, getLevel, LEVELS, type LevelConfig } from "@/game/levels";
import { runLoop } from "@/game/loop";
import {
  checkAnswer,
  displayText,
  generateProblem,
  type Grade,
  type MathLevel,
  type Problem,
} from "@/game/mathGenerator";
import { Renderer } from "@/game/render";
import { BUFF_IDS, POWERUP_TYPES, TOWER_TYPES, type BuffId, type TowerType } from "@/game/types";

const btn = "g-btn";
const btnOn = "g-btn g-btn-gold";
const btnGo = "g-btn g-btn-green";
const MATH_LEVELS: { id: MathLevel; label: string }[] = [
  { id: "easy", label: "Let" },
  { id: "normal", label: "Normal" },
  { id: "hard", label: "Svær" },
];
const KEYS = ["7", "8", "9", "⌫", "4", "5", "6", "-", "1", "2", "3", "/", "0", ","];

/** MVP: menu and game in one page. Nothing is saved. */
export function GameApp() {
  const [grade, setGrade] = useState<Grade>("4-6");
  const [mathLevel, setMathLevel] = useState<MathLevel>("normal");
  const [levelId, setLevelId] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [diamonds, setDiamonds] = useState(0);
  const [buffs, setBuffs] = useState<BuffId[]>([]);
  const buy = (id: BuffId) => {
    const cost = BALANCE.buffs[id].cost;
    if (buffs.includes(id) || diamonds < cost) return;
    setDiamonds(diamonds - cost);
    setBuffs([...buffs, id]);
  };
  const level = levelId === null ? undefined : getLevel(levelId);

  if (level) {
    return (
      <GameView
        key={`${level.id}-${attempt}`}
        level={level}
        grade={grade}
        mathLevel={mathLevel}
        buffs={buffs}
        onDiamonds={(n) => setDiamonds((d) => d + n)}
        onMenu={() => setLevelId(null)}
        onRetry={() => setAttempt((a) => a + 1)}
        onNext={getLevel(level.id + 1) && !level.endless ? () => setLevelId(level.id + 1) : null}
      />
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center gap-5 p-6 text-center">
      <p className="text-6xl leading-none" aria-hidden>🏰</p>
      <h1 className="g-title text-5xl font-extrabold sm:text-6xl">Math Tower Defence</h1>
      <p className="text-xl font-bold">Løs regnestykker, tjen mønter og byg tårne!</p>
      <section className="g-panel w-full p-4">
        <h2 className="mb-2 text-2xl font-bold">Vælg klassetrin</h2>
        <div className="flex flex-wrap justify-center gap-2">
          <button className={grade === "4-6" ? btnOn : btn} onClick={() => setGrade("4-6")}>4.-6. klasse</button>
          <button className={grade === "7-9" ? btnOn : btn} onClick={() => setGrade("7-9")}>7.-9. klasse</button>
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {MATH_LEVELS.map((m) => (
            <button key={m.id} className={mathLevel === m.id ? btnOn : btn} onClick={() => setMathLevel(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </section>
      <section className="g-panel w-full p-4">
        <h2 className="mb-2 text-2xl font-bold">Baner</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {LEVELS.map((l) => (
            <button key={l.id} className={`${btn} flex flex-col gap-2 text-left`} onClick={() => setLevelId(l.id)}>
              <LevelThumb level={l} />
              <span className="flex items-center gap-2">
                <span className="g-badge">{l.id}</span>
                <span className="min-w-0">{l.name}</span>
              </span>
            </button>
          ))}
          <button className={`${btn} flex flex-col gap-2 text-left`} onClick={() => setLevelId(ENDLESS_LEVEL.id)}>
            <LevelThumb level={ENDLESS_LEVEL} />
            <span className="flex items-center gap-2">
              <span className="g-badge">∞</span>
              <span className="min-w-0">Uendelig tilstand</span>
            </span>
          </button>
        </div>
      </section>
      <section className="g-panel w-full p-4">
        <h2 className="mb-1 text-2xl font-bold">Diamantbutik <span className="g-chip ml-2">💎 {diamonds}</span></h2>
        <p className="mb-3 font-bold text-muted-foreground">Vind en bane for at få diamanter: 1 for hver stjerne.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {BUFF_IDS.map((id) => {
            const b = BALANCE.buffs[id];
            const owned = buffs.includes(id);
            return (
              <button
                key={id}
                className={`${owned ? btnOn : btn} flex items-center gap-3 text-left`}
                disabled={!owned && diamonds < b.cost}
                onClick={() => buy(id)}
              >
                <span className="text-3xl" aria-hidden>{b.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block">{b.name}</span>
                  <span className="block text-sm font-bold opacity-80">{b.hint}</span>
                </span>
                <span className="shrink-0">{owned ? "✔ Købt" : `💎 ${b.cost}`}</span>
              </button>
            );
          })}
        </div>
      </section>
      <button className={`${btnGo} px-12 py-3 text-3xl`} onClick={() => setLevelId(1)}>▶ Spil</button>
    </main>
  );
}

const THUMB_GRASS: Record<LevelConfig["theme"], string> = {
  meadow: "#8fd45c",
  forest: "#5faf4c",
  swamp: "#86a877",
  mountain: "#a3c088",
};

/** A small picture of the level's map: paths, river, bridge and build pads. */
function LevelThumb({ level }: { level: LevelConfig }) {
  const { river, bridge, fog } = level.mechanics;
  const pts = (list: readonly { x: number; y: number }[]) => list.map((q) => `${q.x},${q.y}`).join(" ");
  return (
    <svg
      viewBox="0 0 960 600"
      className="w-full rounded-lg border-2 border-black/30"
      role="img"
      aria-label={`Kort over ${level.name}`}
    >
      <rect width="960" height="600" fill={THUMB_GRASS[level.theme]} />
      {river && <polyline points={pts(river.points)} fill="none" stroke="#5db7ee" strokeWidth={river.width + 14} />}
      {level.paths.map((path, i) => (
        <polyline key={`e${i}`} points={pts(path)} fill="none" stroke="#8a5a2b" strokeWidth="64" strokeLinejoin="round" />
      ))}
      {level.paths.map((path, i) => (
        <polyline key={i} points={pts(path)} fill="none" stroke="#e3bd7c" strokeWidth="48" strokeLinejoin="round" />
      ))}
      {bridge && (
        <rect x={bridge.x - 34} y={bridge.y - 34} width="68" height="68" rx="8" fill="#a9743c" stroke="#5a3a1c" strokeWidth="8" />
      )}
      {level.pads.map((pad, i) => (
        <circle
          key={i}
          cx={pad.x}
          cy={pad.y}
          r="24"
          fill={pad.locked ? "#9aa3ad" : "#fff3d1"}
          stroke={pad.locked ? "#4b5560" : "#8a6200"}
          strokeWidth="8"
        />
      ))}
      {fog !== undefined && <rect width="960" height="600" fill="#ffffff" opacity="0.35" />}
    </svg>
  );
}

interface ViewProps {
  level: LevelConfig;
  grade: Grade;
  mathLevel: MathLevel;
  buffs: readonly BuffId[];
  onDiamonds: (n: number) => void;
  onMenu: () => void;
  onRetry: () => void;
  onNext: (() => void) | null;
}

function GameView({ level, grade, mathLevel, buffs, onDiamonds, onMenu, onRetry, onNext }: ViewProps) {
  const start = useRef({ buffs, onDiamonds });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = new Game({
      level,
      adaptiveEnabled: true,
      tutorial: level.id === 1,
      buffs: start.current.buffs,
      onHud: setHud,
      onEnd: (r) => { if (r.diamonds > 0) start.current.onDiamonds(r.diamonds); },
      sfx: playSfx,
    });
    setGame(g);
    const stop = runLoop(g, canvas, new Renderer());
    return stop;
  }, [level]);

  const tap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    game?.tap(((e.clientX - r.left) / r.width) * 960, ((e.clientY - r.top) / r.height) * 600);
  };

  const sel = hud?.selection ?? null;
  const tip = ["① Løs en opgave for at få mønter", "② Tryk på en byggeplads og byg et tårn", "③ Tryk på “Start næste bølge”"][hud?.tutorialStep ?? -1];
  const res = hud?.result ?? null;

  return (
    <main className="flex min-h-screen flex-col gap-4 p-3 lg:flex-row lg:items-start">
      <div className="relative min-w-0 flex-1">
        <canvas
          ref={canvasRef}
          width={960}
          height={600}
          onPointerDown={tap}
          className="g-frame aspect-[8/5] w-full touch-none"
        />
        {tip && (
          <p className="g-panel absolute left-1/2 top-4 -translate-x-1/2 px-4 py-2 text-xl font-bold">
            {tip}
          </p>
        )}
      </div>

      {game && hud && (
        <aside className="g-panel flex shrink-0 flex-col gap-3 p-3 lg:w-80">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xl font-bold">
            <span className="g-chip">🪙 {hud.coins}</span>
            <span className="g-chip">❤️ {hud.lives}</span>
            <span className="g-chip">🚩 Bølge {hud.wave}{hud.totalWaves ? `/${hud.totalWaves}` : ""}</span>
            <button className={btn} onClick={() => game.setPaused(!hud.paused)}>{hud.paused ? "Fortsæt" : "Pause"}</button>
          </div>
          {hud.assist && <span className="text-sm font-bold text-muted-foreground">🍀 Hjælpsom tilstand</span>}

          <div role="group" aria-label="Spilhastighed" className="flex items-center gap-2">
            <span className="text-sm font-bold">Tempo</span>
            {GAME_SPEEDS.map((speed) => (
              <button
                key={speed}
                className={hud.speed === speed ? btnGo : btn}
                aria-pressed={hud.speed === speed}
                onClick={() => game.setSpeed(speed)}
              >
                ×{speed}
              </button>
            ))}
          </div>

          <button className={`${btnGo} py-2 text-xl`} disabled={!hud.canCallWave} onClick={() => game.callNextWave()}>
            Start næste bølge{hud.callBonus > 0 ? ` (+${hud.callBonus} 🪙)` : ""}
            {hud.countdown !== null ? ` · ${hud.countdown}s` : ""}
          </button>

          <MathPanel game={game} hud={hud} grade={grade} mathLevel={mathLevel} />

          <section aria-label="Tårne" className="flex flex-col gap-2 rounded-xl border-2 border-border p-2">
          <h3 className="text-lg font-extrabold leading-tight">
            🏰 Tårne <span className="text-sm font-bold text-muted-foreground">– bygges på en plads og bliver stående</span>
          </h3>
          {sel?.kind === "pad" && (
            <div className="grid grid-cols-2 gap-2">
              {TOWER_TYPES.map((t) => {
                const cost = towerLevelStats(t, 0).cost;
                return (
                  <button key={t} className={btn} disabled={hud.coins < cost} onClick={() => game.build(sel.padId, t)}>
                    {BALANCE.towers[t].icon} {BALANCE.towers[t].name} ({cost})
                  </button>
                );
              })}
            </div>
          )}
          {sel?.kind === "tower" && (
            <div className="flex flex-col gap-2">
              <h4 className="text-center text-lg font-extrabold">
                {BALANCE.towers[sel.type].icon} {BALANCE.towers[sel.type].name} · niveau {sel.level + 1}
              </h4>
              <TowerUpgradeStats type={sel.type} level={sel.level} fog={level.mechanics.fog ?? 1} />
              <div className="grid grid-cols-2 gap-2">
                <button
                  className={btn}
                  disabled={sel.upgradeCost === null || hud.coins < sel.upgradeCost}
                  onClick={() => game.upgrade(sel.towerId)}
                >
                  {sel.upgradeCost === null ? "Maks. niveau" : `Opgrader (${sel.upgradeCost} 🪙)`}
                </button>
                <button className={btn} onClick={() => game.sell(sel.towerId)}>Sælg (+{sel.sellValue})</button>
              </div>
            </div>
          )}
          {!sel && <p className="text-center text-sm font-bold text-muted-foreground">Tryk på en byggeplads eller et tårn på banen.</p>}
          </section>

          <section aria-label="Kræfter" className="flex flex-col gap-2 rounded-xl border-2 border-dashed border-border p-2">
          <h3 className="text-lg font-extrabold leading-tight">
            ✨ Kræfter <span className="text-sm font-bold text-muted-foreground">– ikke tårne, virker én gang</span>
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {POWERUP_TYPES.map((p) => {
              const def = BALANCE.powerUps[p];
              const cd = hud.cooldowns[p];
              return (
                <button
                  key={p}
                  title={def.hint}
                  className={hud.aiming === p ? btnOn : btn}
                  disabled={cd > 0 || hud.coins < def.cost}
                  onClick={() => game.usePowerUp(p)}
                >
                  {def.icon} {def.name} ({cd > 0 ? `${cd}s` : def.cost})
                </button>
              );
            })}
          </div>
          </section>
          <button
            className={btn}
            title="Koster liv, så du kan få færre stjerner."
            disabled={hud.lives <= BALANCE.lifeTrade.lives}
            onClick={() => game.tradeLives()}
          >
            Byt {BALANCE.lifeTrade.lives} ❤️ for {BALANCE.lifeTrade.coins} 🪙
          </button>
          <button className={btn} onClick={onMenu}>Til menuen</button>
        </aside>
      )}

      {res && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 p-4">
          <div className="g-panel g-pop flex w-full max-w-sm flex-col gap-3 p-6 text-center">
            <h2 className="text-4xl font-extrabold">{res.won ? "Sejr!" : res.endless ? `Du nåede bølge ${res.wave}` : "Nederlag"}</h2>
            <p className="g-stars text-6xl leading-none">{"★".repeat(res.stars)}{"☆".repeat(3 - res.stars)}</p>
            {res.diamonds > 0 && <p className="text-2xl font-extrabold">+{res.diamonds} 💎 diamanter</p>}
            <p className="text-xl">Mønter tjent: {res.coinsEarned}</p>
            <p className="text-xl">Rigtige svar: {res.accuracy} % ({res.correct}/{res.total})</p>
            {res.won && onNext && <button className={`${btnGo} py-2 text-xl`} onClick={onNext}>Næste bane</button>}
            <button className={btn} onClick={onRetry}>Prøv igen</button>
            <button className={btn} onClick={onMenu}>Til menuen</button>
          </div>
        </div>
      )}
    </main>
  );
}

function TowerUpgradeStats({ type, level, fog }: { type: TowerType; level: number; fog: number }) {
  const current = towerLevelStats(type, level);
  const next = level < MAX_TOWER_LEVEL ? towerLevelStats(type, level + 1) : null;
  const format = (value: number) => String(Math.round(value * 10) / 10).replace(".", ",");
  const rows = [
    { label: "Skade", now: current.damage, after: next?.damage },
    { label: "Skud/sek.", now: current.rate, after: next?.rate },
    { label: "Rækkevidde", now: Math.round(current.range * fog), after: next ? Math.round(next.range * fog) : undefined },
  ];

  return (
    <div className="rounded-lg border border-border bg-background/40 p-2 text-sm font-bold" aria-label="Tårnets styrke">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-2 py-0.5">
          <span>{row.label}</span>
          <span>
            {format(row.now)}
            {row.after !== undefined && (
              <>
                {" → "}{format(row.after)}
                <span className="ml-1 text-muted-foreground">(+{format(row.after - row.now)})</span>
              </>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Every problem shown this visit, so the same one is not asked again. */
const shownProblems = new Set<string>();
function freshProblem(grade: Grade, mathLevel: MathLevel, prev?: Problem): Problem {
  const p = generateProblem(grade, mathLevel, Math.random, prev, shownProblems);
  shownProblems.add(p.text);
  return p;
}

function MathPanel({ game, hud, grade, mathLevel }: { game: Game; hud: HudState; grade: Grade; mathLevel: MathLevel }) {
  const [problem, setProblem] = useState<Problem>(() => freshProblem(grade, mathLevel));
  const [input, setInput] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const started = useRef(performance.now());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bonus = hud.bonusPad !== null;
  const locked = note !== null && !note.ok;

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const next = (prev: Problem) => {
    setProblem(freshProblem(grade, mathLevel, prev));
    setInput("");
    started.current = performance.now();
  };

  const submit = () => {
    if (locked || input.trim() === "") return;
    const ok = checkAnswer(problem, input);
    const secs = (performance.now() - started.current) / 1000;
    if (timer.current) clearTimeout(timer.current);
    if (bonus) game.answerBonus(ok, secs);
    if (ok) {
      const coins = bonus ? 0 : game.answerMath(true, problem.reward, secs);
      setNote({ ok: true, text: bonus ? "Låst op!" : `Rigtigt! +${coins} 🪙` });
      next(problem);
      timer.current = setTimeout(() => setNote(null), 1200);
    } else {
      if (!bonus) game.answerMath(false, problem.reward, secs);
      setNote({ ok: false, text: `Forkert. Rigtigt svar: ${problem.answerText}` });
      timer.current = setTimeout(() => {
        setNote(null);
        next(problem);
      }, 1800);
    }
  };

  const press = (k: string) => {
    if (locked) return;
    setInput((v) => (k === "⌫" ? v.slice(0, -1) : v + k));
  };

  return (
    <div className={`g-math flex flex-col gap-2 p-2 ${locked ? "g-shake" : ""}`}>
      {bonus && (
        <p className="flex items-center justify-between font-bold">
          Bonusopgave: lås byggepladsen op!
          <button className="underline" onClick={() => game.cancelBonus()}>Fortryd</button>
        </p>
      )}
      <p className="g-slate min-h-16 text-center text-2xl font-extrabold">{displayText(problem)}</p>
      <input
        aria-label="Dit svar"
        inputMode="none"
        autoFocus
        value={input}
        disabled={locked}
        onChange={(e) => setInput(e.target.value.replace(/[^0-9,./-]/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        className="rounded-xl border-[3px] border-[var(--wood-dark)] bg-white p-2 text-center text-2xl font-extrabold text-card-foreground outline-hidden focus:border-[var(--gold-dark)]"
      />
      <p className={`min-h-6 text-center font-bold ${note && !note.ok ? "text-destructive" : ""}`}>
        {note?.text ?? (hud.streak >= 2 ? `Stime: ${hud.streak} i træk (×${hud.multiplier})` : "")}
      </p>
      <div className="grid grid-cols-4 gap-2">
        {KEYS.map((k) => (
          <button key={k} className="g-btn g-key" onClick={() => press(k)}>{k}</button>
        ))}
        <button className={`${btnGo} col-span-2 text-xl`} onClick={submit}>OK</button>
      </div>
    </div>
  );
}
