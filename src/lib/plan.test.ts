import test from "node:test";
import assert from "node:assert/strict";
import { generatePlan, pickReplacement, styleBias, type PlanRecipe } from "./plan.ts";

// Набор, похожий на реальную базу: 18 завтраков, 18 обедов, 18 ужинов, 14 перекусов.
const make = (meal: PlanRecipe["meal"], n: number, base: number, step: number, protein: number, offset: number): PlanRecipe[] =>
  Array.from({ length: n }, (_, i) => ({ id: offset + i, meal, kcal: base + (i % 9) * step, protein: protein + (i % 5) * 3 }));
const recipes = [
  ...make("breakfast", 18, 310, 22, 15, 100), ...make("lunch", 18, 270, 45, 25, 200),
  ...make("dinner", 18, 310, 35, 33, 300), ...make("snack", 14, 165, 15, 5, 400),
];
const days = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 11, 26 + i)).toISOString().slice(0, 10));
const kcalOf = new Map(recipes.map((r) => [r.id, r]));
const totals = (items: ReturnType<typeof generatePlan>, day: string) =>
  items.filter((i) => i.day === day).reduce((a, i) => a + kcalOf.get(i.recipe_id)!.kcal * i.servings, 0);

for (const target of [1500, 2300, 3000]) {
  test(`месяц под норму ${target} ккал: каждый день в пределах 10%`, () => {
    const d = days(30);
    const items = generatePlan(recipes, d, { kcal: target, protein: target * 0.06 }, 7);
    for (const day of d) {
      const k = totals(items, day);
      assert.ok(Math.abs(k - target) / target <= 0.1, `${day}: ${Math.round(k)} при норме ${target}`);
    }
  });
}

test("в каждом дне есть завтрак, обед и ужин; блюда не повторяются два дня подряд", () => {
  const d = days(30);
  const items = generatePlan(recipes, d, { kcal: 2300, protein: 140 }, 3);
  d.forEach((day, i) => {
    const today = items.filter((x) => x.day === day);
    for (const m of ["breakfast", "lunch", "dinner"]) assert.equal(today.filter((x) => x.meal === m).length, 1, `${day} ${m}`);
    if (i > 0) {
      const yesterday = new Set(items.filter((x) => x.day === d[i - 1]).map((x) => x.recipe_id));
      for (const x of today) assert.ok(!yesterday.has(x.recipe_id), `${day}: блюдо ${x.recipe_id} повторяет вчерашнее`);
    }
  });
});

test("за неделю завтраки, обеды и ужины не повторяются", () => {
  const items = generatePlan(recipes, days(7), { kcal: 2300, protein: 140 }, 11);
  for (const m of ["breakfast", "lunch", "dinner"]) {
    const ids = items.filter((x) => x.meal === m).map((x) => x.recipe_id);
    assert.equal(new Set(ids).size, ids.length, m);
  }
});

test("один seed даёт один рацион, разные — разные", () => {
  const a = generatePlan(recipes, days(7), { kcal: 2300, protein: 140 }, 5);
  assert.deepEqual(a, generatePlan(recipes, days(7), { kcal: 2300, protein: 140 }, 5));
  assert.notDeepEqual(a, generatePlan(recipes, days(7), { kcal: 2300, protein: 140 }, 6));
});

test("без блюд на обед сборка сообщает об ошибке", () => {
  assert.throws(() => generatePlan(recipes.filter((r) => r.meal !== "lunch"), days(1), { kcal: 2000, protein: 100 }));
});

test("замена: то же время приёма пищи, близкие калории, без запрещённых блюд", () => {
  const cur = { recipe_id: 200, meal: "lunch" as const, kcal: 540 };
  const r = pickReplacement(recipes, cur, new Set([206]))!;
  assert.equal(r.recipe.meal, "lunch");
  assert.notEqual(r.recipe.id, 200);
  assert.notEqual(r.recipe.id, 206);
  assert.ok(r.diff <= 10, `разница ${r.diff}`);
});

test("готовим на два дня: обед и ужин повторяются на следующий день, калории остаются в норме", () => {
  const d = days(14);
  const big = recipes.map((r) => ({ ...r, yields: r.meal === "lunch" || r.meal === "dinner" ? 4 : 1 }));
  const items = generatePlan(big, d, { kcal: 2300, protein: 140 }, 9, { batch: true });
  for (let i = 0; i < d.length; i += 2) {
    for (const m of ["lunch", "dinner"]) {
      const a = items.find((x) => x.day === d[i] && x.meal === m)!;
      const b = items.find((x) => x.day === d[i + 1] && x.meal === m)!;
      assert.equal(b.recipe_id, a.recipe_id, `${d[i + 1]} ${m}`);
      assert.equal(b.leftover, true);
      assert.equal(a.leftover, false);
    }
    const b1 = items.find((x) => x.day === d[i] && x.meal === "breakfast")!;
    const b2 = items.find((x) => x.day === d[i + 1] && x.meal === "breakfast")!;
    assert.notEqual(b1.recipe_id, b2.recipe_id, "завтраки не повторяются");
  }
  for (const day of d) assert.ok(Math.abs(totals(items, day) - 2300) / 2300 <= 0.1, `${day}: ${Math.round(totals(items, day))}`);
  const distinct = (list: typeof items) => new Set(list.filter((x) => x.meal === "lunch" || x.meal === "dinner").map((x) => x.recipe_id)).size;
  assert.ok(distinct(items) < distinct(generatePlan(big, d, { kcal: 2300, protein: 140 }, 9)), "разных блюд становится меньше");
});

test("блюдо на одну порцию на два дня не растягивается", () => {
  const d = days(2);
  const items = generatePlan(recipes, d, { kcal: 2300, protein: 140 }, 4, { batch: true });
  assert.ok(items.every((x) => !x.leftover));
});

test("стиль питания сдвигает выбор блюд", () => {
  const fish = { kcal: 400, protein: 35, carbs: 30, fish: true, legumes: false, oliveOil: false, redMeat: false };
  const beef = { ...fish, fish: false, redMeat: true };
  assert.ok(styleBias("mediterranean", fish) < styleBias("mediterranean", beef));
  assert.equal(styleBias("balanced", beef), 0);
  assert.ok(styleBias("high_protein", fish) < styleBias("high_protein", { ...fish, protein: 10 }));
  assert.ok(styleBias("low_carb", { ...fish, carbs: 20 }) < styleBias("low_carb", { ...fish, carbs: 70 }));

  // С штрафом у половины обедов рацион на неделю почти не берёт оштрафованные блюда.
  const biased = recipes.map((r) => ({ ...r, bias: r.meal === "lunch" && r.id % 2 === 0 ? 0.15 : 0 }));
  const picked = generatePlan(biased, days(7), { kcal: 2300, protein: 140 }, 2).filter((x) => x.meal === "lunch");
  assert.ok(picked.filter((x) => x.recipe_id % 2 === 0).length <= 1, "оштрафованных обедов не больше одного");
});
