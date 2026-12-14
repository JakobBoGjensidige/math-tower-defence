import { useEffect, useRef, useState } from "react";

import { playSfx } from "@/game/audio";
import { BALANCE, towerLevelStats } from "@/game/balance";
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
import { POWERUP_TYPES, TOWER_TYPES } from "@/game/types";

const btn =
  "rounded-lg border-2 border-foreground/30 bg-secondary px-3 py-2 text-lg font-bold text-secondary-foreground disabled:opacity-40";
const btnOn = "rounded-lg border-2 border-foreground bg-primary px-3 py-2 text-lg font-bold text-primary-foreground";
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
  const level = levelId === null ? undefined : getLevel(levelId);

  if (level) {
    return (
      <GameView
        key={`${level.id}-${attempt}`}
        level={level}
        grade={grade}
        mathLevel={mathLevel}
        onMenu={() => setLevelId(null)}
        onRetry={() => setAttempt((a) => a + 1)}
        onNext={getLevel(level.id + 1) && !level.endless ? () => setLevelId(level.id + 1) : null}
      />
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 p-6 text-center">
      <h1 className="text-5xl font-extrabold">Math Tower Defence</h1>
      <p className="text-xl">Løs regnestykker, tjen mønter og byg tårne!</p>
      <section>
        <h2 className="mb-2 text-2xl font-bold">Vælg klassetrin</h2>
        <div className="flex justify-center gap-2">
          <button className={grade === "4-6" ? btnOn : btn} onClick={() => setGrade("4-6")}>4.-6. klasse</button>
          <button className={grade === "7-9" ? btnOn : btn} onClick={() => setGrade("7-9")}>7.-9. klasse</button>
        </div>
        <div className="mt-2 flex justify-center gap-2">
          {MATH_LEVELS.map((m) => (
            <button key={m.id} className={mathLevel === m.id ? btnOn : btn} onClick={() => setMathLevel(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-2xl font-bold">Baner</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {LEVELS.map((l) => (
            <button key={l.id} className={btn} onClick={() => setLevelId(l.id)}>
              {l.id}. {l.name}
            </button>
          ))}
          <button className={btn} onClick={() => setLevelId(ENDLESS_LEVEL.id)}>∞ Uendelig tilstand</button>
        </div>
      </section>
      <button className={btnOn} onClick={() => setLevelId(1)}>Spil</button>
    </main>
  );
}

interface ViewProps {
  level: LevelConfig;
  grade: Grade;
  mathLevel: MathLevel;
  onMenu: () => void;
  onRetry: () => void;
  onNext: (() => void) | null;
}

function GameView({ level, grade, mathLevel, onMenu, onRetry, onNext }: ViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = new Game({ level, adaptiveEnabled: true, tutorial: level.id === 1, onHud: setHud, sfx: playSfx });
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
    <main className="flex min-h-screen flex-col gap-2 p-2 lg:flex-row">
      <div className="relative min-w-0 flex-1">
        <canvas
          ref={canvasRef}
          width={960}
          height={600}
          onPointerDown={tap}
          className="aspect-[8/5] w-full touch-none rounded-lg border-2 border-foreground/40"
        />
        {tip && (
          <p className="absolute left-1/2 top-2 -translate-x-1/2 rounded-lg bg-card px-4 py-2 text-xl font-bold text-card-foreground shadow-md">
            {tip}
          </p>
        )}
      </div>

      {game && hud && (
        <aside className="flex shrink-0 flex-col gap-2 rounded-lg bg-card p-3 text-card-foreground lg:w-80">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xl font-bold">
            <span>🪙 {hud.coins}</span>
            <span>❤️ {hud.lives}</span>
            <span>Bølge {hud.wave}{hud.totalWaves ? `/${hud.totalWaves}` : ""}</span>
            <button className={btn} onClick={() => game.setPaused(!hud.paused)}>{hud.paused ? "Fortsæt" : "Pause"}</button>
          </div>
          {hud.assist && <span className="text-sm text-muted-foreground">Hjælpsom tilstand</span>}

          <button className={btnOn} disabled={!hud.canCallWave} onClick={() => game.callNextWave()}>
            Start næste bølge{hud.callBonus > 0 ? ` (+${hud.callBonus} 🪙)` : ""}
            {hud.countdown !== null ? ` · ${hud.countdown}s` : ""}
          </button>

          <MathPanel game={game} hud={hud} grade={grade} mathLevel={mathLevel} />

          {sel?.kind === "pad" && (
            <div className="grid grid-cols-2 gap-1">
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
            <div className="grid grid-cols-2 gap-1">
              <button
                className={btn}
                disabled={sel.upgradeCost === null || hud.coins < sel.upgradeCost}
                onClick={() => game.upgrade(sel.towerId)}
              >
                {sel.upgradeCost === null ? "Maks. niveau" : `Opgrader (${sel.upgradeCost})`}
              </button>
              <button className={btn} onClick={() => game.sell(sel.towerId)}>Sælg (+{sel.sellValue})</button>
            </div>
          )}
          {!sel && <p className="text-sm text-muted-foreground">Tryk på en byggeplads eller et tårn på banen.</p>}

          <div className="grid grid-cols-2 gap-1">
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
          <button className={btn} onClick={onMenu}>Til menuen</button>
        </aside>
      )}

      {res && (
        <div className="fixed inset-0 flex items-center justify-center bg-foreground/60 p-4">
          <div className="flex w-full max-w-sm flex-col gap-3 rounded-xl bg-card p-6 text-center text-card-foreground">
            <h2 className="text-4xl font-extrabold">{res.won ? "Sejr!" : res.endless ? `Du nåede bølge ${res.wave}` : "Nederlag"}</h2>
            <p className="text-4xl">{"★".repeat(res.stars)}{"☆".repeat(3 - res.stars)}</p>
            <p className="text-xl">Mønter tjent: {res.coinsEarned}</p>
            <p className="text-xl">Rigtige svar: {res.accuracy} % ({res.correct}/{res.total})</p>
            {res.won && onNext && <button className={btnOn} onClick={onNext}>Næste bane</button>}
            <button className={btn} onClick={onRetry}>Prøv igen</button>
            <button className={btn} onClick={onMenu}>Til menuen</button>
          </div>
        </div>
      )}
    </main>
  );
}

function MathPanel({ game, hud, grade, mathLevel }: { game: Game; hud: HudState; grade: Grade; mathLevel: MathLevel }) {
  const [problem, setProblem] = useState<Problem>(() => generateProblem(grade, mathLevel, Math.random));
  const [input, setInput] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const started = useRef(performance.now());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bonus = hud.bonusPad !== null;
  const locked = note !== null && !note.ok;

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const next = (prev: Problem) => {
    setProblem(generateProblem(grade, mathLevel, Math.random, prev));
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
    <div className={`flex flex-col gap-2 rounded-lg border-2 p-2 ${locked ? "animate-pulse border-destructive" : "border-foreground/30"}`}>
      {bonus && (
        <p className="flex items-center justify-between font-bold">
          Bonusopgave: lås byggepladsen op!
          <button className="underline" onClick={() => game.cancelBonus()}>Fortryd</button>
        </p>
      )}
      <p className="min-h-16 text-center text-2xl font-extrabold">{displayText(problem)}</p>
      <input
        aria-label="Dit svar"
        inputMode="none"
        autoFocus
        value={input}
        disabled={locked}
        onChange={(e) => setInput(e.target.value.replace(/[^0-9,./-]/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        className="rounded-lg border-2 border-foreground/40 bg-background p-2 text-center text-2xl font-bold"
      />
      <p className={`min-h-6 text-center font-bold ${note && !note.ok ? "text-destructive" : ""}`}>
        {note?.text ?? (hud.streak >= 2 ? `Stime: ${hud.streak} i træk (×${hud.multiplier})` : "")}
      </p>
      <div className="grid grid-cols-4 gap-1">
        {KEYS.map((k) => (
          <button key={k} className={btn} onClick={() => press(k)}>{k}</button>
        ))}
        <button className={`${btnOn} col-span-2`} onClick={submit}>OK</button>
      </div>
    </div>
  );
}
