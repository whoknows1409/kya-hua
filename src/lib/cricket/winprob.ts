// Win-probability model, trained in pipeline/scripts/train_winprob.py.
// The base features here must match base_inning1 / base_inning2 there;
// winprob.test.ts checks that both sides agree on sample inputs.
import model from "@/data/model/winprob_model.json";

interface LogisticModel {
  terms: number[][];
  mean: number[];
  scale: number[];
  coef: number[];
  intercept: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function baseInning1(runs: number, wicketsLeft: number, ballsLeft: number, par: number): number[] {
  const parRate = par / 120;
  const projected = runs + parRate * ballsLeft * (0.55 + (0.45 * wicketsLeft) / 10);
  return [projected / par - 1, wicketsLeft / 10, ballsLeft / 120];
}

export function baseInning2(runsNeeded: number, wicketsLeft: number, ballsLeft: number, par: number): number[] {
  const parRate = par / 120;
  const reqRate = runsNeeded / Math.max(ballsLeft, 1);
  const difficulty = Math.log(clamp(reqRate / parRate, 0.05, 20));
  return [difficulty, wicketsLeft / 10, ballsLeft / 120, Math.sqrt(runsNeeded / par)];
}

function predict(m: LogisticModel, base: number[]): number {
  let z = m.intercept;
  for (let k = 0; k < m.terms.length; k++) {
    let v = 1;
    for (const j of m.terms[k]) v *= base[j];
    z += (m.coef[k] * (v - m.mean[k])) / m.scale[k];
  }
  return 1 / (1 + Math.exp(-z));
}

/** Chance the team batting first wins, during the first innings. */
export function winProbInning1(runs: number, wicketsLeft: number, ballsLeft: number, par: number): number {
  return predict(model.inning1 as LogisticModel, baseInning1(runs, wicketsLeft, ballsLeft, par));
}

/** Chance the chasing team wins. Settled states return exactly 0 or 1. */
export function winProbChase(runsNeeded: number, wicketsLeft: number, ballsLeft: number, par: number): number {
  if (runsNeeded <= 0) return 1;
  if (wicketsLeft <= 0 || ballsLeft <= 0) return 0;
  return predict(model.inning2 as LogisticModel, baseInning2(runsNeeded, wicketsLeft, ballsLeft, par));
}

export const modelMetrics = model.metrics;
