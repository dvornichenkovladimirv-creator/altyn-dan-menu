import test from "node:test";
import assert from "node:assert/strict";
import { ageOn, bmr, calcTargets, applyOverrides } from "./nutrition.ts";

const today = new Date(2026, 11, 24);

test("возраст учитывает, был ли день рождения в этом году", () => {
  assert.equal(ageOn("1990-12-24", today), 36);
  assert.equal(ageOn("1990-12-25", today), 35);
});

test("основной обмен по Миффлину — Сан Жеору", () => {
  // 10*80 + 6.25*180 - 5*36 + 5 = 1750
  assert.equal(bmr({ sex: "male", birthDate: "1990-06-01", heightCm: 180, weightKg: 80 }, today), 1750);
  // 10*60 + 6.25*165 - 5*30 - 161 = 1320.25
  assert.equal(bmr({ sex: "female", birthDate: "1996-06-01", heightCm: 165, weightKg: 60 }, today), 1320.25);
});

test("норма для мужчины на снижении веса", () => {
  const t = calcTargets(
    { sex: "male", birthDate: "1990-06-01", heightCm: 180, weightKg: 80, activity: "moderate", goal: "lose" },
    today,
  );
  // 1750 * 1.55 = 2712.5; * 0.85 = 2305.6 -> 2310
  assert.equal(t.tdee, 2713);
  assert.equal(t.kcal, 2310);
  assert.equal(t.protein, 144);
  assert.equal(t.fat, 72);
  assert.equal(t.carbs, Math.round((2310 - 144 * 4 - 72 * 9) / 4));
});

test("калории не опускаются ниже безопасного минимума", () => {
  const t = calcTargets(
    { sex: "female", birthDate: "1960-01-01", heightCm: 150, weightKg: 45, activity: "sedentary", goal: "lose" },
    today,
  );
  assert.equal(t.kcal, 1200);
});

test("ручные значения перекрывают расчёт, углеводы добираются остатком", () => {
  const calc = { kcal: 2000, protein: 120, fat: 70, carbs: 223 };
  assert.deepEqual(applyOverrides(calc, {}), calc);
  // (1800 - 480 - 630) / 4 = 172.5 -> 173
  assert.deepEqual(applyOverrides(calc, { kcal: 1800, fat: null }), { kcal: 1800, protein: 120, fat: 70, carbs: 173 });
  assert.equal(applyOverrides(calc, { kcal: 1800, carbs: 200 }).carbs, 200);
});
