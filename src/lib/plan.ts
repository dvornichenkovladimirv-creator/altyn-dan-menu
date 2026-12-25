// Сборка рациона: на каждый день подбираются завтрак, обед, ужин и перекус так,
// чтобы калории и белок были близки к норме, а блюда не повторялись слишком часто.
import type { Meal } from "./meals";

export type PlanRecipe = { id: number; meal: Meal; kcal: number; protein: number };
export type PlanItem = { day: string; meal: Meal; recipe_id: number; servings: number };
export type PlanTarget = { kcal: number; protein: number };

// Допустимое число порций по приёмам пищи; у перекуса 0 значит «без перекуса».
const SERVINGS: Record<Meal, number[]> = {
  breakfast: [1, 1.5],
  lunch: [1, 1.5, 2],
  dinner: [1, 1.5, 2],
  snack: [0, 1, 2],
};
const ORDER: Meal[] = ["breakfast", "lunch", "dinner", "snack"];
const POOL = 5; // сколько блюд на приём пищи перебирается в один день

// Детерминированный генератор: один и тот же seed даёт один и тот же рацион.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dayScore(kcal: number, protein: number, target: PlanTarget): number {
  return Math.abs(kcal - target.kcal) / target.kcal + 0.5 * Math.max(0, (target.protein - protein) / target.protein);
}

export function generatePlan(recipes: PlanRecipe[], days: string[], target: PlanTarget, seed = 1): PlanItem[] {
  const random = rng(seed);
  const byMeal = Object.fromEntries(ORDER.map((m) => [m, recipes.filter((r) => r.meal === m)])) as Record<Meal, PlanRecipe[]>;
  for (const m of ["breakfast", "lunch", "dinner"] as const)
    if (!byMeal[m].length) throw new Error(`Нет блюд для приёма пищи: ${m}`);

  const lastUsed = new Map<number, number>();
  const items: PlanItem[] = [];

  days.forEach((day, d) => {
    // Кандидаты: давно не использованные блюда, порядок среди равных случайный.
    const pools = ORDER.map((m) =>
      byMeal[m].map((r) => ({ r, key: (lastUsed.get(r.id) ?? -1000) + random() * 0.9 }))
        .sort((a, b) => a.key - b.key).slice(0, POOL).map((x) => x.r));

    let best: { score: number; pick: { r: PlanRecipe; s: number }[] } | null = null;
    const walk = (i: number, pick: { r: PlanRecipe; s: number }[], kcal: number, protein: number, penalty: number) => {
      if (i === ORDER.length) {
        const score = dayScore(kcal, protein, target) + penalty;
        if (!best || score < best.score) best = { score, pick: [...pick] };
        return;
      }
      const meal = ORDER[i];
      const pool = pools[i].length ? pools[i] : [null];
      for (const r of pool) {
        for (const s of SERVINGS[meal]) {
          if (!r) { if (s === 0) walk(i + 1, pick, kcal, protein, penalty); continue; }
          if (s === 0) { walk(i + 1, pick, kcal, protein, penalty); continue; }
          const gap = d - (lastUsed.get(r.id) ?? -1000);
          // Повтор на следующий день почти запрещён, в пределах недели — нежелателен.
          const repeat = gap <= 1 ? 1 : gap <= 3 ? 0.15 : gap <= 6 ? 0.04 : 0;
          pick.push({ r, s });
          walk(i + 1, pick, kcal + r.kcal * s, protein + r.protein * s, penalty + repeat);
          pick.pop();
        }
        if (!r) break;
      }
    };
    walk(0, [], 0, 0, 0);

    for (const { r, s } of best!.pick) {
      lastUsed.set(r.id, d);
      items.push({ day, meal: r.meal, recipe_id: r.id, servings: s });
    }
  });
  return items;
}

// Замена блюда: другое блюдо того же приёма пищи с близкой калорийностью, не занятое в соседние дни.
export function pickReplacement(recipes: PlanRecipe[], current: { recipe_id: number; meal: Meal; kcal: number }, avoid: Set<number>) {
  let best: { recipe: PlanRecipe; servings: number; diff: number } | null = null;
  for (const r of recipes) {
    if (r.meal !== current.meal || r.id === current.recipe_id || avoid.has(r.id) || !(r.kcal > 0)) continue;
    for (const s of SERVINGS[current.meal]) {
      if (s === 0) continue;
      const diff = Math.abs(r.kcal * s - current.kcal);
      if (!best || diff < best.diff) best = { recipe: r, servings: s, diff };
    }
  }
  return best;
}
