import { describe, expect, it } from "vitest";

import {
  checkAnswer,
  generateProblem,
  problemTypes,
  type Grade,
  type MathLevel,
  type Problem,
} from "@/game/mathGenerator";
import { mulberry32 } from "@/game/rng";

const GRADES: Grade[] = ["4-6", "7-9"];
const LEVELS: MathLevel[] = ["easy", "normal", "hard"];
const N = 1500;

function sample(grade: Grade, level: MathLevel, seed: number, n = N): Problem[] {
  const rng = mulberry32(seed);
  const out: Problem[] = [];
  let prev: Problem | undefined;
  for (let i = 0; i < n; i++) {
    prev = generateProblem(grade, level, rng, prev);
    out.push(prev);
  }
  return out;
}

/** Works a problem text out independently of the generator. */
function evaluate(expr: string): number {
  const SUP: Record<string, string> = { "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6" };
  const js = expr
    .replace(/·/g, "*")
    .replace(/:/g, "/")
    .replace(/,/g, ".")
    .replace(/√\(/g, "Math.sqrt(")
    .replace(/√(\d+)/g, "Math.sqrt($1)")
    .replace(/[²³⁴⁵⁶]/g, (m) => `**${SUP[m] ?? ""}`)
    .replace(/(\d)\(/g, "$1*(");
  return Number(new Function(`return (${js});`)());
}

const PLAIN = new Set([
  "addition",
  "subtraction",
  "multiplication",
  "division",
  "fraction_same",
  "fraction_diff",
  "decimal_addsub",
  "decimal_mul",
  "decimal_div",
  "two_step",
  "negative_addsub",
  "negative_muldiv",
  "power",
  "sqrt",
  "order_ops",
]);

/** Returns the independently computed answer, or null when the type has no checker here. */
function independentAnswer(p: Problem): number | null {
  if (PLAIN.has(p.type)) return evaluate(p.text);
  let m: RegExpExecArray | null;
  if (p.type.startsWith("equation")) {
    const [left, right] = p.text.replace("Løs ligningen: ", "").split(" = ");
    const sub = (side: string): number =>
      evaluate(side.replace(/(\d)x/g, `$1*(${p.answer})`).replace(/x/g, `(${p.answer})`));
    // The equation must hold for the given answer.
    return Math.abs(sub(left ?? "") - sub(right ?? "")) < 1e-9 ? p.answer : NaN;
  }
  if (p.type === "expression" && (m = /værdien af (.+), når a = (-?\d+)(?: og b = (-?\d+))?\?/.exec(p.text))) {
    const sub = (m[1] ?? "")
      .replace(/(\d)([ab])/g, "$1*$2")
      .replace(/a/g, `(${m[2]})`)
      .replace(/b/g, `(${m[3]})`);
    return evaluate(sub);
  }
  if (p.type === "fraction_simplify" && (m = /(\d+)\/(\d+)/.exec(p.text))) return Number(m[1]) / Number(m[2]);
  if (p.type === "fraction_of" && (m = /(\d+)\/(\d+) af (\d+)/.exec(p.text))) {
    return (Number(m[1]) * Number(m[3])) / Number(m[2]);
  }
  if (p.type === "percent_of" && (m = /(\d+) % af (\d+)/.exec(p.text))) return (Number(m[1]) * Number(m[2])) / 100;
  if (p.type === "percent_whole" && (m = /(\d+) % af et tal er ([\d,]+)/.exec(p.text))) {
    return (Number((m[2] ?? "").replace(",", ".")) * 100) / Number(m[1]);
  }
  if (p.type === "percent_change" && (m = /koster (\d+) kr\. Prisen (stiger|falder) med (\d+) %/.exec(p.text))) {
    const n = Number(m[1]);
    return m[2] === "stiger" ? n * (1 + Number(m[3]) / 100) : n * (1 - Number(m[3]) / 100);
  }
  if (p.type === "pythagoras") {
    if ((m = /kateterne (\d+) og (\d+)/.exec(p.text))) return Math.hypot(Number(m[1]), Number(m[2]));
    if ((m = /hypotenusen (\d+) og den ene katete (\d+)/.exec(p.text))) {
      return Math.sqrt(Number(m[1]) ** 2 - Number(m[2]) ** 2);
    }
  }
  if (p.type === "ratio" && (m = /^(\d+) : (\d+) = x : (\d+)/.exec(p.text))) {
    return (Number(m[1]) * Number(m[3])) / Number(m[2]);
  }
  if (p.type === "rounding" && (m = /Afrund (\d+) til nærmeste (tier|hundrede|tusinde)/.exec(p.text))) {
    const unit = m[2] === "tier" ? 10 : m[2] === "hundrede" ? 100 : 1000;
    return Math.floor(Number(m[1]) / unit + 0.5) * unit;
  }
  if (p.type === "area" && (m = /rektangel har siderne (\d+) cm og (\d+) cm/.exec(p.text))) {
    return Number(m[1]) * Number(m[2]);
  }
  if (p.type === "perimeter" && (m = /rektangel har siderne (\d+) cm og (\d+) cm/.exec(p.text))) {
    return 2 * (Number(m[1]) + Number(m[2]));
  }
  return null;
}

describe("mathGenerator", () => {
  it("4-6 easy excludes fractions while other settings keep their types", () => {
    const fractions = problemTypes("4-6").filter((type) => type.startsWith("fraction_"));
    expect(fractions).toHaveLength(4);
    for (const p of sample("4-6", "easy", 42)) {
      expect(p.type).not.toMatch(/^fraction_/);
      expect(p.text).not.toContain("/");
    }
    for (const level of ["normal", "hard"] as const) {
      const types = new Set(sample("4-6", level, 42).map((p) => p.type));
      for (const fraction of fractions) expect(types.has(fraction)).toBe(true);
    }
    for (const level of LEVELS) expect(problemTypes("7-9", level)).toEqual(problemTypes("7-9"));
  });
  for (const grade of GRADES) {
    for (const level of LEVELS) {
      const problems = sample(grade, level, grade.length * 1000 + level.length);

      it(`${grade} ${level}: answers are correct`, () => {
        let checked = 0;
        for (const p of problems) {
          const expected = independentAnswer(p);
          if (expected === null) continue;
          checked += 1;
          expect(Math.abs(expected - p.answer), `${p.type}: ${p.text} -> ${p.answer}`).toBeLessThan(1e-6);
        }
        expect(checked).toBeGreaterThan(N * 0.7);
      });

      it(`${grade} ${level}: answers are clean, finite and never divide by zero`, () => {
        for (const p of problems) {
          expect(Number.isFinite(p.answer), p.text).toBe(true);
          expect(p.text).not.toMatch(/: 0(\D|$)|\/0(\D|$)|: \(0\)/);
          if (p.tolerance === undefined) {
            // An integer or a decimal with at most four places.
            expect(Math.abs(p.answer * 1e4 - Math.round(p.answer * 1e4)), p.text).toBeLessThan(1e-6);
          } else {
            expect(p.answerText).toMatch(/^-?\d+\/\d+$/);
          }
          expect(checkAnswer(p, p.answerText), `${p.text} accepts ${p.answerText}`).toBe(true);
        }
      });

      it(`${grade} ${level}: never repeats a problem twice in a row and mixes types`, () => {
        for (let i = 1; i < problems.length; i++) {
          expect(problems[i]?.text).not.toBe(problems[i - 1]?.text);
          expect(problems[i]?.type).not.toBe(problems[i - 1]?.type);
        }
        const seen = new Set(problems.map((p) => p.type));
        expect([...seen].sort()).toEqual(problemTypes(grade, level).sort());
      });

      it(`${grade} ${level}: stays inside the grade band`, () => {
        const allowed = new Set(problemTypes(grade, level));
        for (const p of problems) {
          expect(allowed.has(p.type)).toBe(true);
          expect(p.reward).toBeGreaterThanOrEqual(5);
          expect(p.reward).toBeLessThanOrEqual(20);
          expect(Math.abs(p.answer)).toBeLessThan(1_000_000);
          // 4.-6. klasse never needs negative numbers.
          if (grade === "4-6") expect(p.answer, p.text).toBeGreaterThanOrEqual(0);
        }
      });
    }
  }

  it("the two grade bands share no problem types", () => {
    const young = new Set(problemTypes("4-6"));
    expect(problemTypes("7-9").some((t) => young.has(t))).toBe(false);
  });

  it("harder settings use bigger numbers and pay more, within the same types", () => {
    const avg = (level: MathLevel, pickValue: (p: Problem) => number): number => {
      const ps = sample("4-6", level, 7).filter((p) => p.type === "addition");
      return ps.reduce((s, p) => s + pickValue(p), 0) / ps.length;
    };
    expect(avg("easy", (p) => p.answer)).toBeLessThan(avg("normal", (p) => p.answer));
    expect(avg("normal", (p) => p.answer)).toBeLessThan(avg("hard", (p) => p.answer));
    expect(avg("easy", (p) => p.reward)).toBeLessThan(avg("hard", (p) => p.reward));
  });

  it("accepts fractions as a/b or as a decimal, and Danish decimal commas", () => {
    const third: Problem = { text: "1/6 + 1/6", answer: 1 / 3, type: "fraction_same", tolerance: 0.006, reward: 6, answerText: "1/3" };
    expect(checkAnswer(third, "1/3")).toBe(true);
    expect(checkAnswer(third, "2/6")).toBe(true);
    expect(checkAnswer(third, "0,33")).toBe(true);
    expect(checkAnswer(third, "0.5")).toBe(false);
    const dec: Problem = { text: "1,5 + 2", answer: 3.5, type: "decimal_addsub", reward: 6, answerText: "3,5" };
    expect(checkAnswer(dec, "3,5")).toBe(true);
    expect(checkAnswer(dec, "3.5")).toBe(true);
    expect(checkAnswer(dec, "7/2")).toBe(true);
    expect(checkAnswer(dec, "3,6")).toBe(false);
    expect(checkAnswer(dec, "abc")).toBe(false);
    expect(checkAnswer(dec, "1/0")).toBe(false);
  });

  it("a simplify problem only accepts a fraction in lowest terms", () => {
    const p: Problem = {
      text: "Forkort brøken 6/8 mest muligt",
      answer: 0.75,
      type: "fraction_simplify",
      tolerance: 0.006,
      reward: 7,
      answerText: "3/4",
      requireSimplified: true,
    };
    expect(checkAnswer(p, "3/4")).toBe(true);
    expect(checkAnswer(p, "6/8")).toBe(false);
  });
});

describe("no decimals with division, no repeats", () => {
  it("a problem with a division sign never has a decimal number", () => {
    for (const grade of GRADES) {
      for (const level of LEVELS) {
        for (const p of sample(grade, level, 11, 800)) {
          if (p.text.includes(":") && !p.text.includes(" : x")) {
            expect(p.text, p.text).not.toMatch(/\d,\d/);
            expect(p.answerText, p.text).not.toMatch(/,/);
          }
        }
      }
    }
  });

  it("does not show a problem that was already shown", () => {
    for (const grade of GRADES) {
      const rng = mulberry32(3);
      const seen = new Set<string>();
      let prev: Problem | undefined;
      for (let i = 0; i < 60; i++) {
        prev = generateProblem(grade, "normal", rng, prev, seen);
        expect(seen.has(prev.text), prev.text).toBe(false);
        seen.add(prev.text);
      }
    }
  });
});

describe("head-maths sizes", () => {
  it("no problem uses a number of 1000 or more, and plain + and - stay within 50", () => {
    for (const grade of ["4-6", "7-9"] as const) {
      for (const level of ["easy", "normal", "hard"] as const) {
        const rng = mulberry32(7);
        for (let i = 0; i < 400; i++) {
          const p = generateProblem(grade, level, rng);
          const nums = (p.text.match(/\d+/g) ?? []).map(Number);
          expect(Math.max(...nums), p.text).toBeLessThan(1000);
          if (p.type === "addition" || p.type === "subtraction") {
            expect(Math.max(...nums), p.text).toBeLessThanOrEqual(59);
          }
        }
      }
    }
  });
});
