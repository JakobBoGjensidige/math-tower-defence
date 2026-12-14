/**
 * Pure maths-problem generator. No browser or game imports, so it is easy to test.
 * Multiplication is written with "·" and division with ":", as in Danish schoolbooks.
 */
export type Grade = "4-6" | "7-9";
export type MathLevel = "easy" | "normal" | "hard";
export type Rng = () => number;

export type ProblemType =
  | "addition"
  | "subtraction"
  | "multiplication"
  | "division"
  | "fraction_same"
  | "fraction_diff"
  | "fraction_simplify"
  | "fraction_of"
  | "decimal_addsub"
  | "decimal_mul"
  | "decimal_div"
  | "two_step"
  | "place_value"
  | "rounding"
  | "negative_addsub"
  | "negative_muldiv"
  | "equation_one"
  | "equation_two"
  | "equation_paren"
  | "percent_of"
  | "percent_change"
  | "percent_whole"
  | "power"
  | "sqrt"
  | "order_ops"
  | "ratio"
  | "area"
  | "perimeter"
  | "pythagoras"
  | "expression";

export interface Problem {
  text: string;
  answer: number;
  type: ProblemType;
  /** Allowed distance from the answer (used when a fraction is typed as a decimal). */
  tolerance?: number;
  /** Coins for a correct answer (5-20, more for harder problem types). */
  reward: number;
  /** The answer as shown to the player, e.g. "2/3" or "3,5". */
  answerText: string;
  /** A typed fraction must be in lowest terms. */
  requireSimplified?: boolean;
}

type L = 0 | 1 | 2;
interface Raw {
  text: string;
  answer: number;
  answerText?: string;
  tolerance?: number;
  requireSimplified?: boolean;
}
type Gen = (rng: Rng, l: L) => Raw;
interface TypeDef {
  type: ProblemType;
  weight: number;
  reward: readonly [number, number, number];
  gen: Gen;
}

const ri = (rng: Rng, lo: number, hi: number): number =>
  Math.min(hi, lo + Math.floor(rng() * (hi - lo + 1)));
function pick<T>(rng: Rng, items: readonly T[]): T {
  const v = items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
  if (v === undefined) throw new Error("pick from empty list");
  return v;
}
const lv = <T>(l: L, a: T, b: T, c: T): T => (l === 0 ? a : l === 1 ? b : c);
const nz = (rng: Rng, max: number, min = 1): number => {
  const v = ri(rng, min, max);
  return rng() < 0.5 ? -v : v;
};
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const r4 = (n: number): number => Math.round(n * 1e4) / 1e4;
/** Negative numbers get brackets: (-6). */
const neg = (n: number): string => (n < 0 ? `(${n})` : `${n}`);
/** A signed term: "+ 4" or "- 4". */
const st = (n: number): string => (n < 0 ? `- ${-n}` : `+ ${n}`);
const coef = (c: number, v = "x"): string => (c === 1 ? v : c === -1 ? `-${v}` : `${c}${v}`);
const SUP = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶"];
const sup = (n: number): string => SUP[n] ?? `^${n}`;

/** Danish number format: decimal comma, at most four decimals. */
export function formatNumber(n: number): string {
  return String(r4(n)).replace(".", ",");
}

function fraction(text: string, num: number, den: number): Raw {
  const d0 = gcd(num, den);
  const n = num / d0;
  const d = den / d0;
  if (d === 1) return { text, answer: n };
  return { text, answer: n / d, answerText: `${n}/${d}`, tolerance: 0.006 };
}

const PLACES = ["enernes", "tiernes", "hundredernes", "tusindernes", "titusindernes", "hundredtusindernes"];
const DEC_PLACES = ["tiendedelenes", "hundrededelenes", "tusindedelenes"];
const UNIT_ONE = ["ener", "tier", "hundrede", "tusinde", "titusinde"];
const UNIT_MANY = ["enere", "tiere", "hundreder", "tusinder", "titusinder"];

// ---------------------------------------------------------------- 4.-6. klasse
const GRADE_4_6: TypeDef[] = [
  {
    type: "addition",
    weight: 10,
    reward: [5, 6, 8],
    gen: (rng, l) => {
      const lo = lv(l, 10, 100, 1000);
      const hi = lv(l, 99, 999, 9999);
      const a = ri(rng, lo, hi);
      const b = ri(rng, lo, hi);
      if (l === 2 && rng() < 0.4) {
        const c = ri(rng, 100, 999);
        return { text: `${a} + ${b} + ${c}`, answer: a + b + c };
      }
      return { text: `${a} + ${b}`, answer: a + b };
    },
  },
  {
    type: "subtraction",
    weight: 10,
    reward: [5, 6, 8],
    gen: (rng, l) => {
      const lo = lv(l, 10, 100, 1000);
      const hi = lv(l, 99, 999, 9999);
      const x = ri(rng, lo, hi);
      const y = ri(rng, lo, hi);
      let a = Math.max(x, y);
      const b = Math.min(x, y);
      if (a === b) a += ri(rng, 1, 9);
      return { text: `${a} - ${b}`, answer: a - b };
    },
  },
  {
    type: "multiplication",
    weight: 12,
    reward: [5, 8, 12],
    gen: (rng, l) => {
      const a = ri(rng, lv(l, 2, 2, 11), lv(l, 10, 9, 40));
      const b = ri(rng, lv(l, 2, 11, 11), lv(l, 10, 99, 99));
      return rng() < 0.5
        ? { text: `${a} · ${b}`, answer: a * b }
        : { text: `${b} · ${a}`, answer: a * b };
    },
  },
  {
    type: "division",
    weight: 10,
    reward: [6, 8, 12],
    gen: (rng, l) => {
      const b = ri(rng, lv(l, 2, 2, 11), lv(l, 10, 9, 25));
      const q = ri(rng, lv(l, 2, 11, 11), lv(l, 10, 99, 60));
      return { text: `${b * q} : ${b}`, answer: q };
    },
  },
  {
    type: "fraction_same",
    weight: 6,
    reward: [6, 7, 8],
    gen: (rng, l) => {
      const d = ri(rng, lv(l, 3, 5, 7), lv(l, 8, 12, 20));
      if (rng() < 0.5) {
        const a = ri(rng, 1, d - 2);
        const b = ri(rng, 1, d - 1 - a);
        return fraction(`${a}/${d} + ${b}/${d}`, a + b, d);
      }
      const a = ri(rng, 2, d - 1);
      const b = ri(rng, 1, a - 1);
      return fraction(`${a}/${d} - ${b}/${d}`, a - b, d);
    },
  },
  {
    type: "fraction_diff",
    weight: 6,
    reward: [8, 11, 14],
    gen: (rng, l) => {
      let d1: number;
      let d2: number;
      if (l === 0) {
        d1 = ri(rng, 2, 6);
        d2 = d1 * ri(rng, 2, 3);
      } else {
        const lo = lv(l, 2, 2, 3);
        const hi = lv(l, 6, 6, 12);
        d1 = ri(rng, lo, hi);
        d2 = ri(rng, lo, hi);
        if (d2 === d1) d2 = d1 === hi ? lo : d1 + 1;
      }
      let n1 = ri(rng, 1, d1 - 1);
      let n2 = ri(rng, 1, d2 - 1);
      const cmp = n1 * d2 - n2 * d1;
      if (rng() < 0.5 || cmp === 0) {
        return fraction(`${n1}/${d1} + ${n2}/${d2}`, n1 * d2 + n2 * d1, d1 * d2);
      }
      if (cmp < 0) {
        [n1, n2] = [n2, n1];
        [d1, d2] = [d2, d1];
      }
      return fraction(`${n1}/${d1} - ${n2}/${d2}`, n1 * d2 - n2 * d1, d1 * d2);
    },
  },
  {
    type: "fraction_simplify",
    weight: 5,
    reward: [7, 8, 10],
    gen: (rng, l) => {
      const d = ri(rng, 2, lv(l, 6, 10, 15));
      let n = ri(rng, 1, d - 1);
      while (gcd(n, d) !== 1) n -= 1;
      const k = ri(rng, 2, lv(l, 4, 6, 9));
      return {
        text: `Forkort brøken ${n * k}/${d * k} mest muligt`,
        answer: n / d,
        answerText: `${n}/${d}`,
        tolerance: 0.006,
        requireSimplified: true,
      };
    },
  },
  {
    type: "fraction_of",
    weight: 6,
    reward: [7, 9, 11],
    gen: (rng, l) => {
      const d = ri(rng, 2, lv(l, 5, 8, 12));
      const n = l === 0 ? 1 : ri(rng, 1, d - 1);
      const m = ri(rng, 2, lv(l, 10, 12, 25));
      return { text: `Hvad er ${n}/${d} af ${d * m}?`, answer: n * m };
    },
  },
  {
    type: "decimal_addsub",
    weight: 8,
    reward: [6, 8, 10],
    gen: (rng, l) => {
      const s = lv(l, 10, 100, 100);
      const max = lv(l, 99, 2000, 9999);
      let x = ri(rng, 1, max);
      let y = ri(rng, 1, max);
      if (l === 2) y = Math.max(10, Math.round(y / 10) * 10);
      if (x % s === 0) x += 1;
      if (rng() < 0.5) return { text: `${formatNumber(x / s)} + ${formatNumber(y / s)}`, answer: r4((x + y) / s) };
      if (x < y) [x, y] = [y, x];
      if (x === y) x += 3;
      return { text: `${formatNumber(x / s)} - ${formatNumber(y / s)}`, answer: r4((x - y) / s) };
    },
  },
  {
    type: "decimal_mul",
    weight: 5,
    reward: [7, 9, 13],
    gen: (rng, l) => {
      const s = lv(l, 10, 100, 10);
      let a = ri(rng, lv(l, 1, 1, 11), lv(l, 99, 999, 199));
      if (a % s === 0) a += 1;
      const n = ri(rng, lv(l, 2, 2, 11), lv(l, 9, 9, 20));
      return { text: `${formatNumber(a / s)} · ${n}`, answer: r4((a * n) / s) };
    },
  },
  {
    type: "decimal_div",
    weight: 5,
    reward: [8, 10, 14],
    gen: (rng, l) => {
      const s = lv(l, 10, 100, 10);
      let q = ri(rng, lv(l, 1, 1, 11), lv(l, 99, 999, 199));
      if (q % s === 0) q += 1;
      const n = ri(rng, lv(l, 2, 2, 11), lv(l, 9, 9, 20));
      return { text: `${formatNumber((q * n) / s)} : ${n}`, answer: r4(q / s) };
    },
  },
  {
    type: "two_step",
    weight: 9,
    reward: [7, 9, 13],
    gen: (rng, l) => {
      if (l === 0) {
        const a = ri(rng, 2, 9);
        const b = ri(rng, 2, 9);
        const c = ri(rng, 1, 20);
        return rng() < 0.5
          ? { text: `${a} · ${b} + ${c}`, answer: a * b + c }
          : { text: `${c} + ${a} · ${b}`, answer: a * b + c };
      }
      const v = ri(rng, 0, 2);
      if (l === 1) {
        const a = ri(rng, 2, 12);
        const b = ri(rng, 2, 12);
        if (v === 0) {
          const c = ri(rng, 1, Math.min(30, a * b - 1));
          return { text: `${a} · ${b} - ${c}`, answer: a * b - c };
        }
        if (v === 1) {
          const c = ri(rng, 5, 40);
          return { text: `${c} + ${a} · ${b}`, answer: c + a * b };
        }
        const c = ri(rng, 2, 30);
        return { text: `${a * b} : ${a} + ${c}`, answer: b + c };
      }
      if (v === 0) {
        const a = ri(rng, 2, 15);
        const b = ri(rng, 2, 15);
        const c = ri(rng, 2, 9);
        const d = ri(rng, 1, Math.min(30, (a + b) * c - 1));
        return { text: `(${a} + ${b}) · ${c} - ${d}`, answer: (a + b) * c - d };
      }
      if (v === 1) {
        const a = ri(rng, 2, 12);
        const b = ri(rng, 2, 12);
        const c = ri(rng, 2, 12);
        const d = ri(rng, 2, 12);
        return { text: `${a} · ${b} + ${c} · ${d}`, answer: a * b + c * d };
      }
      const a = ri(rng, 3, 12);
      const b = ri(rng, 3, 12);
      const c = ri(rng, 2, 9);
      const q = ri(rng, 2, 8);
      return { text: `${a} · ${b} - ${c * q} : ${c}`, answer: a * b - q };
    },
  },
  {
    type: "place_value",
    weight: 5,
    reward: [5, 6, 8],
    gen: (rng, l) => {
      if (l < 2 && rng() < 0.4) {
        const places = lv(l, 3, 5, 5);
        const parts: string[] = [];
        let value = 0;
        for (let i = places - 1; i >= 0; i--) {
          const d = i === places - 1 ? ri(rng, 1, 9) : ri(rng, 0, 9);
          if (d === 0) continue;
          value += d * 10 ** i;
          parts.push(`${d} ${(d === 1 ? UNIT_ONE[i] : UNIT_MANY[i]) ?? ""}`);
        }
        const last = parts.pop() ?? "";
        const list = parts.length > 0 ? `${parts.join(", ")} og ${last}` : last;
        return { text: `Skriv tallet: ${list}`, answer: value };
      }
      if (l === 2) {
        const whole = ri(rng, 10, 999);
        const decimals = ri(rng, 2, 3);
        let frac = "";
        for (let i = 0; i < decimals; i++) frac += String(ri(rng, i === decimals - 1 ? 1 : 0, 9));
        const shown = `${whole},${frac}`;
        if (rng() < 0.7) {
          const i = ri(rng, 0, decimals - 1);
          return {
            text: `Hvilket ciffer står på ${DEC_PLACES[i] ?? ""} plads i tallet ${shown}?`,
            answer: Number(frac[i] ?? "0"),
          };
        }
        const digits = String(whole);
        const i = ri(rng, 0, digits.length - 1);
        return {
          text: `Hvilket ciffer står på ${PLACES[i] ?? ""} plads i tallet ${shown}?`,
          answer: Number(digits[digits.length - 1 - i] ?? "0"),
        };
      }
      const n = ri(rng, lv(l, 100, 10000, 0), lv(l, 9999, 999999, 0));
      const digits = String(n);
      const i = ri(rng, 0, digits.length - 1);
      return {
        text: `Hvilket ciffer står på ${PLACES[i] ?? ""} plads i tallet ${n}?`,
        answer: Number(digits[digits.length - 1 - i] ?? "0"),
      };
    },
  },
  {
    type: "rounding",
    weight: 6,
    reward: [5, 7, 9],
    gen: (rng, l) => {
      if (l === 2) {
        let v = ri(rng, 1001, 99999);
        if (v % 10 === 0) v += ri(rng, 1, 9);
        const shown = formatNumber(v / 1000);
        const mode = ri(rng, 0, 2);
        if (mode === 0) return { text: `Afrund ${shown} til nærmeste hele tal`, answer: Math.round(v / 1000) };
        if (mode === 1) return { text: `Afrund ${shown} til én decimal`, answer: Math.round(v / 100) / 10 };
        return { text: `Afrund ${shown} til to decimaler`, answer: Math.round(v / 10) / 100 };
      }
      const big = l === 1;
      const n = big ? ri(rng, 1000, 99999) : ri(rng, 101, 999);
      const toHigher = rng() < 0.5;
      const unit = big ? (toHigher ? 1000 : 100) : toHigher ? 100 : 10;
      const name = unit === 10 ? "tier" : unit === 100 ? "hundrede" : "tusinde";
      return { text: `Afrund ${n} til nærmeste ${name}`, answer: Math.round(n / unit) * unit };
    },
  },
];

// ---------------------------------------------------------------- 7.-9. klasse
const TRIPLES: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [20, 21, 29],
];

const GRADE_7_9: TypeDef[] = [
  {
    type: "negative_addsub",
    weight: 9,
    reward: [6, 7, 10],
    gen: (rng, l) => {
      const m = lv(l, 10, 20, 50);
      let a = nz(rng, m);
      const b = nz(rng, m);
      if (a > 0 && b > 0) a = -a;
      const plus = rng() < 0.5;
      if (l === 2 && rng() < 0.5) {
        const c = nz(rng, m);
        return {
          text: `${a} ${plus ? "+" : "-"} ${neg(b)} - ${neg(c)}`,
          answer: (plus ? a + b : a - b) - c,
        };
      }
      return { text: `${a} ${plus ? "+" : "-"} ${neg(b)}`, answer: plus ? a + b : a - b };
    },
  },
  {
    type: "negative_muldiv",
    weight: 8,
    reward: [6, 8, 11],
    gen: (rng, l) => {
      const m = lv(l, 9, 12, 15);
      let a = nz(rng, m, 2);
      const b = nz(rng, m, 2);
      if (a > 0 && b > 0) a = -a;
      if (l === 2 && rng() < 0.35) {
        const c = nz(rng, 5, 2);
        return { text: `${neg(a)} · ${neg(b)} · ${neg(c)}`, answer: a * b * c };
      }
      if (rng() < 0.5) return { text: `${neg(a)} · ${neg(b)}`, answer: a * b };
      return { text: `${neg(a * b)} : ${neg(a)}`, answer: b };
    },
  },
  {
    type: "equation_one",
    weight: 8,
    reward: [7, 8, 10],
    gen: (rng, l) => {
      const m = lv(l, 10, 15, 30);
      const x = ri(rng, -m, m);
      const a = ri(rng, 2, lv(l, 12, 20, 40));
      const v = ri(rng, 0, l === 0 ? 2 : 3);
      const eq =
        v === 0
          ? `x + ${a} = ${x + a}`
          : v === 1
            ? `x - ${a} = ${x - a}`
            : v === 2
              ? `${Math.min(a, 12)}x = ${Math.min(a, 12) * x}`
              : `x : ${Math.min(a, 9)} = ${x}`;
      const answer = v === 3 ? x * Math.min(a, 9) : x;
      return { text: `Løs ligningen: ${eq}`, answer };
    },
  },
  {
    type: "equation_two",
    weight: 9,
    reward: [10, 12, 16],
    gen: (rng, l) => {
      const m = lv(l, 8, 12, 15);
      const x = ri(rng, -m, m);
      const a = ri(rng, 2, lv(l, 5, 9, 12));
      const b = nz(rng, lv(l, 10, 20, 30));
      if (l === 2 && rng() < 0.5) {
        const c = ri(rng, 1, a - 1);
        const d = (a - c) * x + b;
        const right = d === 0 ? coef(c) : `${coef(c)} ${st(d)}`;
        return { text: `Løs ligningen: ${a}x ${st(b)} = ${right}`, answer: x };
      }
      return { text: `Løs ligningen: ${a}x ${st(b)} = ${a * x + b}`, answer: x };
    },
  },
  {
    type: "equation_paren",
    weight: 6,
    reward: [11, 14, 18],
    gen: (rng, l) => {
      const m = lv(l, 6, 10, 15);
      const x = ri(rng, -m, m);
      const a = ri(rng, 2, lv(l, 5, 8, 12));
      const b = nz(rng, lv(l, 9, 12, 20));
      if (l === 2 && rng() < 0.4) {
        const d = nz(rng, 20);
        return { text: `Løs ligningen: ${a}(x ${st(b)}) ${st(d)} = ${a * (x + b) + d}`, answer: x };
      }
      return { text: `Løs ligningen: ${a}(x ${st(b)}) = ${a * (x + b)}`, answer: x };
    },
  },
  {
    type: "percent_of",
    weight: 7,
    reward: [7, 9, 13],
    gen: (rng, l) => {
      const p = pick(rng, lv(l, [10, 20, 25, 50, 75], [5, 15, 30, 35, 40, 45, 60, 70, 80, 90], [8, 12, 17, 23, 65, 120, 150]));
      const n = ri(rng, 1, 20) * lv(l, 20, 20, 50);
      return { text: `Hvad er ${p} % af ${n}?`, answer: r4((p * n) / 100) };
    },
  },
  {
    type: "percent_change",
    weight: 6,
    reward: [10, 13, 17],
    gen: (rng, l) => {
      const p = pick(rng, lv(l, [10, 20, 50], [5, 15, 25, 30, 40], [8, 12, 35, 45, 60]));
      const n = ri(rng, 1, lv(l, 20, 25, 20)) * lv(l, 10, 20, 50);
      const up = rng() < 0.5;
      const change = (p * n) / 100;
      if (l === 2 && rng() < 0.4) {
        const after = r4(up ? n + change : n - change);
        return {
          text: `En pris ${up ? "stiger" : "falder"} fra ${n} kr. til ${formatNumber(after)} kr. Hvor mange procent ${up ? "stiger" : "falder"} den?`,
          answer: p,
        };
      }
      return {
        text: `En vare koster ${n} kr. Prisen ${up ? "stiger" : "falder"} med ${p} %. Hvad er den nye pris i kr.?`,
        answer: r4(up ? n + change : n - change),
      };
    },
  },
  {
    type: "percent_whole",
    weight: 5,
    reward: [10, 13, 16],
    gen: (rng, l) => {
      const p = pick(rng, lv(l, [10, 20, 25, 50], [5, 15, 30, 40, 60, 75], [8, 12, 35, 45, 125]));
      const unit = 100 / gcd(p, 100);
      const whole = unit * ri(rng, 1, lv(l, 10, 12, 15));
      return { text: `${p} % af et tal er ${(p * whole) / 100}. Hvad er tallet?`, answer: whole };
    },
  },
  {
    type: "power",
    weight: 6,
    reward: [6, 8, 12],
    gen: (rng, l) => {
      if (l === 0) {
        if (rng() < 0.75) {
          const a = ri(rng, 2, 10);
          return { text: `${a}²`, answer: a * a };
        }
        const a = ri(rng, 2, 3);
        return { text: `${a}³`, answer: a ** 3 };
      }
      if (l === 1) {
        const v = ri(rng, 0, 2);
        if (v === 0) {
          const a = ri(rng, 6, 12);
          return { text: `${a}²`, answer: a * a };
        }
        if (v === 1) {
          const a = ri(rng, 2, 5);
          return { text: `${a}³`, answer: a ** 3 };
        }
        const e = ri(rng, 4, 6);
        return { text: `2${sup(e)}`, answer: 2 ** e };
      }
      const v = ri(rng, 0, 2);
      if (v === 0) {
        const a = -ri(rng, 2, 6);
        const e = ri(rng, 2, 3);
        return { text: `(${a})${sup(e)}`, answer: a ** e };
      }
      const a = ri(rng, 3, 12);
      const b = ri(rng, 2, 5);
      if (v === 1) return { text: `${a}² + ${b}³`, answer: a * a + b ** 3 };
      const c = ri(rng, 2, 11);
      return { text: `${a}² - ${c}²`, answer: a * a - c * c };
    },
  },
  {
    type: "sqrt",
    weight: 5,
    reward: [6, 8, 13],
    gen: (rng, l) => {
      if (l === 0) {
        const a = ri(rng, 2, 10);
        return { text: `√${a * a}`, answer: a };
      }
      if (l === 1) {
        const a = ri(rng, 2, 15);
        if (rng() < 0.6) return { text: `√${a * a}`, answer: a };
        const b = ri(rng, 2, 10);
        return { text: `√${a * a} + √${b * b}`, answer: a + b };
      }
      const v = ri(rng, 0, 2);
      if (v === 0) {
        const a = ri(rng, 11, 20);
        return { text: `√${a * a}`, answer: a };
      }
      if (v === 1) {
        const t = pick(rng, TRIPLES.slice(0, 3));
        const k = ri(rng, 1, 2);
        return { text: `√(${(t[0] * k) ** 2} + ${(t[1] * k) ** 2})`, answer: t[2] * k };
      }
      const a = ri(rng, 8, 15);
      const b = ri(rng, 2, 6);
      return { text: `√${a * a} - ${b}²`, answer: a - b * b };
    },
  },
  {
    type: "order_ops",
    weight: 8,
    reward: [8, 11, 16],
    gen: (rng, l) => {
      const a = ri(rng, 2, 9);
      const b = ri(rng, 1, 9);
      const c = ri(rng, 1, 9);
      const d = ri(rng, 1, 12);
      const q = ri(rng, 2, 9);
      if (l === 0) {
        const v = ri(rng, 0, 2);
        if (v === 0) return { text: `${a} · (${b} + ${c})`, answer: a * (b + c) };
        if (v === 1) return { text: `(${a} + ${b}) · ${c + 1}`, answer: (a + b) * (c + 1) };
        return { text: `${(b + c) * q} : (${b} + ${c})`, answer: q };
      }
      if (l === 1) {
        const v = ri(rng, 0, 3);
        if (v === 0) return { text: `${a} · (${b} + ${c}) - ${d}`, answer: a * (b + c) - d };
        if (v === 1) return { text: `(${a + b} - ${b}) · (${c} + ${d})`, answer: a * (c + d) };
        if (v === 2) return { text: `${(b + c) * q} : (${b} + ${c}) + ${d}`, answer: q + d };
        return { text: `${d} - ${a} · (${b} - ${c + b})`, answer: d - a * (b - (c + b)) };
      }
      const v = ri(rng, 0, 2);
      const e = ri(rng, 1, 6);
      if (v === 0) {
        return { text: `(${a + b} - ${b})² - ${c} · (${d} + ${e})`, answer: a * a - c * (d + e) };
      }
      if (v === 1) return { text: `${a} · (${b} - ${b + e})² + ${d}`, answer: a * e * e + d };
      return { text: `${-a} · (${b} - ${b + c}) + ${d}`, answer: -a * -c + d };
    },
  },
  {
    type: "ratio",
    weight: 6,
    reward: [8, 10, 14],
    gen: (rng, l) => {
      const hi = lv(l, 4, 6, 9);
      let a = ri(rng, 1, hi);
      let b = ri(rng, 1, hi);
      while (a === b || gcd(a, b) !== 1) {
        a = ri(rng, 1, hi);
        b = ri(rng, 2, hi);
      }
      const k = ri(rng, 2, lv(l, 5, 8, 12));
      const v = ri(rng, 0, l === 2 ? 2 : 1);
      if (v === 0) return { text: `${a} : ${b} = x : ${b * k}. Hvad er x?`, answer: a * k };
      if (v === 1) {
        return {
          text: `I en klasse er forholdet mellem drenge og piger ${a}:${b}. Der er ${a * k} drenge. Hvor mange piger er der?`,
          answer: b * k,
        };
      }
      return {
        text: `${(a + b) * k} kr. deles i forholdet ${a}:${b}. Hvor mange kr. er den største del?`,
        answer: Math.max(a, b) * k,
      };
    },
  },
  {
    type: "area",
    weight: 5,
    reward: [7, 10, 14],
    gen: (rng, l) => {
      const a = ri(rng, 2, lv(l, 12, 15, 25));
      const b = ri(rng, 2, lv(l, 12, 15, 25));
      if (l === 0) {
        if (rng() < 0.3) return { text: `Et kvadrat har sidelængden ${a} cm. Hvad er arealet i cm²?`, answer: a * a };
        return { text: `Et rektangel har siderne ${a} cm og ${b} cm. Hvad er arealet i cm²?`, answer: a * b };
      }
      if (l === 1 || rng() < 0.5) {
        return {
          text: `En trekant har grundlinjen ${2 * a} cm og højden ${b} cm. Hvad er arealet i cm²?`,
          answer: a * b,
        };
      }
      const h = 2 * ri(rng, 2, 8);
      return {
        text: `Et trapez har de parallelle sider ${a} cm og ${a + b} cm og højden ${h} cm. Hvad er arealet i cm²?`,
        answer: ((a + a + b) * h) / 2,
      };
    },
  },
  {
    type: "perimeter",
    weight: 4,
    reward: [6, 9, 14],
    gen: (rng, l) => {
      const a = ri(rng, 2, lv(l, 15, 25, 40));
      const b = ri(rng, 2, lv(l, 15, 25, 40));
      if (l === 0) {
        if (rng() < 0.3) return { text: `Et kvadrat har sidelængden ${a} cm. Hvad er omkredsen i cm?`, answer: 4 * a };
        return { text: `Et rektangel har siderne ${a} cm og ${b} cm. Hvad er omkredsen i cm?`, answer: 2 * (a + b) };
      }
      if (l === 1) {
        if (rng() < 0.5) return { text: `Et kvadrat har omkredsen ${4 * a} cm. Hvad er sidelængden i cm?`, answer: a };
        return {
          text: `Et rektangel har omkredsen ${2 * (a + b)} cm og længden ${a} cm. Hvad er bredden i cm?`,
          answer: b,
        };
      }
      if (rng() < 0.5) {
        const side = ri(rng, 3, 12);
        return { text: `Et kvadrat har arealet ${side * side} cm². Hvad er omkredsen i cm?`, answer: 4 * side };
      }
      const t = pick(rng, TRIPLES.slice(0, 3));
      const k = ri(rng, 1, 3);
      return {
        text: `En retvinklet trekant har kateterne ${t[0] * k} cm og ${t[1] * k} cm. Hvad er trekantens omkreds i cm?`,
        answer: (t[0] + t[1] + t[2]) * k,
      };
    },
  },
  {
    type: "pythagoras",
    weight: 5,
    reward: [10, 14, 20],
    gen: (rng, l) => {
      const t = pick(rng, l === 0 ? TRIPLES.slice(0, 1) : l === 1 ? TRIPLES.slice(0, 3) : TRIPLES);
      const k = ri(rng, 1, lv(l, 3, 3, 4));
      const [a, b, c] = [t[0] * k, t[1] * k, t[2] * k];
      if (l === 0 || (l === 1 && rng() < 0.6) || (l === 2 && rng() < 0.3)) {
        return {
          text: `En retvinklet trekant har kateterne ${a} og ${b}. Hvor lang er hypotenusen?`,
          answer: c,
        };
      }
      const known = rng() < 0.5 ? a : b;
      return {
        text: `En retvinklet trekant har hypotenusen ${c} og den ene katete ${known}. Hvor lang er den anden katete?`,
        answer: known === a ? b : a,
      };
    },
  },
  {
    type: "expression",
    weight: 7,
    reward: [8, 10, 15],
    gen: (rng, l) => {
      const m = lv(l, 5, 8, 10);
      const a = nz(rng, m);
      const k = ri(rng, 2, lv(l, 5, 7, 9));
      const c = ri(rng, 1, lv(l, 9, 12, 15));
      const ask = (expr: string, extra = ""): string =>
        `Hvad er værdien af ${expr}, når a = ${a}${extra}?`;
      if (l === 0) return { text: ask(`${k}a + ${c}`), answer: k * a + c };
      if (l === 1) {
        const v = ri(rng, 0, 2);
        if (v === 0) return { text: ask(`${k}a - ${c}`), answer: k * a - c };
        if (v === 1) return { text: ask(`a² + ${c}`), answer: a * a + c };
        return { text: ask(`${c} - ${k}a`), answer: c - k * a };
      }
      const v = ri(rng, 0, 2);
      if (v === 0) return { text: ask(`a² - ${k}a`), answer: a * a - k * a };
      if (v === 1) return { text: ask(`${k}(a + ${c})`), answer: k * (a + c) };
      const b = nz(rng, m);
      const j = ri(rng, 2, 6);
      return { text: ask(`${k}a + ${j}b`, ` og b = ${b}`), answer: k * a + j * b };
    },
  },
];

const BANK: Record<Grade, TypeDef[]> = { "4-6": GRADE_4_6, "7-9": GRADE_7_9 };
const LEVEL_INDEX: Record<MathLevel, L> = { easy: 0, normal: 1, hard: 2 };

/** The problem types a grade band can produce. */
export function problemTypes(grade: Grade): ProblemType[] {
  return BANK[grade].map((d) => d.type);
}

function pickType(defs: TypeDef[], rng: Rng, avoid: ProblemType | undefined): TypeDef {
  const pool = defs.filter((d) => d.type !== avoid);
  const total = pool.reduce((s, d) => s + d.weight, 0);
  let roll = rng() * total;
  for (const def of pool) {
    roll -= def.weight;
    if (roll < 0) return def;
  }
  const fallback = pool[pool.length - 1];
  if (!fallback) throw new Error("no problem types");
  return fallback;
}

/**
 * Makes one problem. Pass the previous problem to be sure the next one differs:
 * the same text is never returned twice in a row and the type changes each time.
 */
export function generateProblem(
  grade: Grade,
  level: MathLevel,
  rng: Rng,
  previous?: Pick<Problem, "text" | "type">,
): Problem {
  const defs = BANK[grade];
  const l = LEVEL_INDEX[level];
  for (let attempt = 0; ; attempt++) {
    const def = pickType(defs, rng, previous?.type);
    const raw = def.gen(rng, l);
    if (attempt < 20 && (raw.text === previous?.text || !Number.isFinite(raw.answer))) continue;
    const answer = Object.is(raw.answer, -0) ? 0 : raw.answer;
    const problem: Problem = {
      text: raw.text,
      answer,
      type: def.type,
      reward: Math.max(5, Math.min(20, def.reward[l])),
      answerText: raw.answerText ?? formatNumber(answer),
    };
    if (raw.tolerance !== undefined) problem.tolerance = raw.tolerance;
    if (raw.requireSimplified) problem.requireSimplified = true;
    return problem;
  }
}

/** Reads what the player typed: "12", "-3,5", "3.5" or "2/3". */
export function parseAnswer(input: string): { value: number; num?: number; den?: number } | null {
  const s = input.replace(/\s+/g, "").replace(/−/g, "-").replace(/,/g, ".");
  const frac = /^(-?\d+)\/(\d+)$/.exec(s);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    if (den === 0) return null;
    return { value: num / den, num, den };
  }
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const value = Number(s);
  return Number.isFinite(value) ? { value } : null;
}

/** True when the typed answer is right. Fractions may be typed as "a/b" or as a decimal. */
export function checkAnswer(problem: Problem, input: string): boolean {
  const parsed = parseAnswer(input);
  if (!parsed) return false;
  if (
    problem.requireSimplified &&
    parsed.num !== undefined &&
    parsed.den !== undefined &&
    gcd(parsed.num, parsed.den) !== 1
  ) {
    return false;
  }
  return Math.abs(parsed.value - problem.answer) <= Math.max(problem.tolerance ?? 0, 1e-9);
}

/** Plain calculations get " = ?" added; questions and instructions are shown as they are. */
export function displayText(problem: Pick<Problem, "text">): string {
  return /\?$|^(Løs|Forkort|Skriv|Afrund)/.test(problem.text) ? problem.text : `${problem.text} = ?`;
}
