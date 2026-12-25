// Сборка рациона: на каждый день подбираются завтрак, обед, ужин и перекус так,
// чтобы калории и белок были близки к норме, а блюда не повторялись слишком часто.
import type { Meal } from "./meals";

// bias — штраф стиля питания (0 — блюдо подходит стилю, больше — подходит хуже);
// yields — на сколько порций рассчитан рецепт (нужно, чтобы готовить на два дня).
export type PlanRecipe = { id: number; meal: Meal; kcal: number; protein: number; bias?: number; yields?: number };
export type PlanItem = { day: string; meal: Meal; recipe_id: number; servings: number; leftover?: boolean };
export type PlanOptions = { batch?: boolean };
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

export function generatePlan(recipes: PlanRecipe[], days: string[], target: PlanTarget, seed = 1, options: PlanOptions = {}): PlanItem[] {
  const random = rng(seed);
  const byMeal = Object.fromEntries(ORDER.map((m) => [m, recipes.filter((r) => r.meal === m)])) as Record<Meal, PlanRecipe[]>;
  for (const m of ["breakfast", "lunch", "dinner"] as const)
    if (!byMeal[m].length) throw new Error(`Нет блюд для приёма пищи: ${m}`);

  const lastUsed = new Map<number, number>();
  const items: PlanItem[] = [];
  // «Готовим на два дня»: обед и ужин чётного дня повторяются на следующий, если рецепт даёт 2+ порции.
  let cooked: Partial<Record<Meal, PlanRecipe>> = {};

  days.forEach((day, d) => {
    // Кандидаты: давно не использованные блюда, порядок среди равных случайный.
    const secondDay = options.batch === true && d % 2 === 1;
    const forced = new Set<number>();
    const pools = ORDER.map((m) => {
      const again = secondDay ? cooked[m] : undefined;
      if (again && (again.yields ?? 1) >= 2) { forced.add(again.id); return [again]; }
      return byMeal[m].map((r) => ({ r, key: (lastUsed.get(r.id) ?? -1000) + random() * 0.9 + (r.bias ?? 0) * 40 }))
        .sort((a, b) => a.key - b.key).slice(0, POOL).map((x) => x.r);
    });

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
          const repeat = forced.has(r.id) ? 0 : gap <= 1 ? 1 : gap <= 3 ? 0.15 : gap <= 6 ? 0.04 : 0;
          pick.push({ r, s });
          walk(i + 1, pick, kcal + r.kcal * s, protein + r.protein * s, penalty + repeat + (r.bias ?? 0));
          pick.pop();
        }
        if (!r) break;
      }
    };
    walk(0, [], 0, 0, 0);

    const today: Partial<Record<Meal, PlanRecipe>> = {};
    for (const { r, s } of best!.pick) {
      lastUsed.set(r.id, d);
      today[r.meal] = r;
      items.push({ day, meal: r.meal, recipe_id: r.id, servings: s, leftover: forced.has(r.id) });
    }
    // Запоминаем только обед и ужин: завтраки и перекусы готовятся быстро и каждый день разные.
    cooked = secondDay ? {} : { lunch: today.lunch, dinner: today.dinner };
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

// Стили питания. Штраф считается из состава блюда, без ручных меток.
export type PlanStyle = "balanced" | "high_protein" | "mediterranean" | "low_carb";

export const STYLES: Record<PlanStyle, { label: string; hint: string }> = {
  balanced: { label: "Сбалансированный", hint: "Все блюда каталога без предпочтений" },
  high_protein: { label: "Больше белка", hint: "Блюда с высокой долей белка, норма белка +20 %" },
  mediterranean: { label: "Средиземноморский", hint: "Чаще рыба, бобовые, овощи и оливковое масло; красное мясо реже" },
  low_carb: { label: "Меньше углеводов", hint: "Блюда, где углеводы дают меньше трети калорий" },
};

export type RecipeFacts = { kcal: number; protein: number; carbs: number; fish: boolean; legumes: boolean; oliveOil: boolean; redMeat: boolean };

export function styleBias(style: PlanStyle, f: RecipeFacts): number {
  if (!(f.kcal > 0)) return 0;
  if (style === "high_protein") {
    const share = (f.protein * 4) / f.kcal;
    return share >= 0.28 ? 0 : share >= 0.2 ? 0.05 : 0.15;
  }
  if (style === "low_carb") {
    const share = (f.carbs * 4) / f.kcal;
    return share <= 0.3 ? 0 : share <= 0.45 ? 0.06 : 0.18;
  }
  if (style === "mediterranean") {
    if (f.redMeat) return 0.14;
    return f.fish || f.legumes || f.oliveOil ? 0 : 0.05;
  }
  return 0;
}
