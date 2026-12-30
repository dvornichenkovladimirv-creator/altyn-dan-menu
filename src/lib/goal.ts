// Цель по весу со сроком: ровный график от старта до даты и сравнение с ним сглаженного веса.
import type { WeightPoint } from "./weight.ts";
import { kcalForRate, type Sex } from "./nutrition.ts";

export type GoalPlan = { startDay: string; startKg: number; targetDay: string; targetKg: number };

// Верхняя граница темпа: снижение до 1 % веса в неделю, набор до 0,5 %. Быстрее — это уже мышцы и вода или жир.
const MAX_RATE = { lose: 0.01, gain: 0.005 };
const num = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
const toDay = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
const r1 = (n: number) => Math.round(n * 10) / 10;

// Вес по графику на указанный день; до старта и после срока — крайние значения.
export function plannedKg(p: GoalPlan, day: string): number {
  const total = num(p.targetDay) - num(p.startDay);
  const k = total > 0 ? Math.min(1, Math.max(0, (num(day) - num(p.startDay)) / total)) : 1;
  return p.startKg + (p.targetKg - p.startKg) * k;
}

export const ratePerWeek = (fromKg: number, toKg: number, fromDay: string, toDayStr: string) => ((toKg - fromKg) * 7) / Math.max(1, num(toDayStr) - num(fromDay));

// Самая ранняя разумная дата для такой цели.
export function earliestDay(startKg: number, targetKg: number, startDay: string): string {
  const max = startKg * (targetKg < startKg ? MAX_RATE.lose : MAX_RATE.gain);
  return toDay(num(startDay) + Math.ceil((Math.abs(targetKg - startKg) / max) * 7));
}

export type GoalStatus = {
  state: "done" | "ahead" | "on" | "behind" | "late";
  gapKg: number;           // на сколько кг расходится с графиком, всегда ≥ 0
  daysLeft: number;
  needPerWeek: number;     // темп, нужный с сегодняшнего дня
  tooFast: boolean;        // нужный темп уже выше разумного — срок пора сдвигать
  newDay: string;          // разумная дата от сегодняшнего веса
  percent: number;
};

export function goalStatus(p: GoalPlan, currentKg: number, today: string): GoalStatus {
  const down = p.targetKg < p.startKg;
  const left = down ? currentKg - p.targetKg : p.targetKg - currentKg;
  const total = Math.abs(p.targetKg - p.startKg);
  const daysLeft = num(p.targetDay) - num(today);
  const gap = down ? currentKg - plannedKg(p, today) : plannedKg(p, today) - currentKg; // > 0 — отстаём
  const tolerance = Math.max(0.3, total * 0.05); // обычные колебания отставанием не считаем
  const needPerWeek = daysLeft > 0 ? ratePerWeek(currentKg, p.targetKg, today, p.targetDay) : 0;
  const newDay = earliestDay(currentKg, p.targetKg, today);
  return {
    state: left <= 0.05 ? "done" : daysLeft <= 0 ? "late" : gap > tolerance ? "behind" : gap < -tolerance ? "ahead" : "on",
    gapKg: r1(Math.abs(gap)), daysLeft: Math.max(0, daysLeft), needPerWeek: Math.round(needPerWeek * 100) / 100,
    tooFast: left > 0.05 && daysLeft > 0 && num(newDay) > num(p.targetDay), newDay,
    percent: total > 0 ? Math.round(Math.min(1, Math.max(0, 1 - left / total)) * 100) : 100,
  };
}

export type Checkpoint = { day: string; kg: number; result: "hit" | "miss" | "next" | "future" | "unknown" };

// Контрольные точки: от двух до шести равных отрезков, около двух недель каждый или длиннее.
// Прошедшая точка засчитана, если сглаженный вес рядом с датой был не хуже графика.
export function checkpoints(p: GoalPlan, smooth: WeightPoint[], today: string): Checkpoint[] {
  const total = num(p.targetDay) - num(p.startDay);
  const count = Math.min(6, Math.max(2, Math.round(total / 14)));
  const down = p.targetKg < p.startKg;
  let next = false;
  return Array.from({ length: count }, (_, i) => {
    const day = toDay(num(p.startDay) + Math.round((total * (i + 1)) / count));
    const kg = r1(plannedKg(p, day));
    if (day >= today) { const first = !next; next = true; return { day, kg, result: first ? "next" : "future" }; }
    const near = [...smooth].reverse().find((w) => w.day <= day && num(day) - num(w.day) <= 7);
    if (!near) return { day, kg, result: "unknown" };
    return { day, kg, result: (down ? near.kg <= kg + 0.2 : near.kg >= kg - 0.2) ? "hit" : "miss" };
  });
}

export type GoalKcal = { state: GoalStatus["state"]; gapKg: number; kcal: number | null; low: boolean };

// Норма калорий, при которой цель будет достигнута в срок; после достижения — для удержания веса.
// kcal = null, если срок нереален; low — вышло бы ниже безопасного минимума.
export function goalKcal(p: GoalPlan, currentKg: number, today: string, tdee: number, sex: Sex): GoalKcal {
  const s = goalStatus(p, currentKg, today);
  const possible = s.state !== "late" && !s.tooFast;
  const kcal = possible ? kcalForRate(tdee, s.state === "done" ? 0 : s.needPerWeek, sex) : null;
  return { state: s.state, gapKg: s.gapKg, kcal, low: possible && kcal == null };
}

// Меньшую разницу с текущей нормой не предлагаем: она в пределах погрешности дневника.
export const NORM_STEP = 75;
