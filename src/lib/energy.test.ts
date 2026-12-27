import test from "node:test";
import assert from "node:assert/strict";
import { realEnergy } from "./energy.ts";
import { shiftDay } from "./dates.ts";
import { kcalFor, kcalForRate } from "./nutrition.ts";

const today = "2026-12-27";
const at = (i: number) => shiftDay(today, i - 21); // день i из 0…21
const weights = (perWeek: number, days = [0, 3, 7, 10, 14, 18, 21]) => days.map((i) => ({ day: at(i), kg: 90 + (perWeek / 7) * i }));
const food = (kcal: number, n = 21) => Array.from({ length: n }, (_, i) => ({ day: at(i), kcal }));

test("расход = съеденное минус изменение веса", () => {
  const lose = realEnergy(weights(-0.5), food(2200), today, 1800, 2800);
  assert.equal(lose.status, "ready");
  if (lose.status === "ready") { assert.equal(lose.tdee, 2750); assert.equal(lose.avgKcal, 2200); assert.equal(lose.ratePerWeek, -0.5); } // 2200 + 0,5 × 7700 / 7
  const flat = realEnergy(weights(0), food(2600), today, 1800, 2800);
  assert.ok(flat.status === "ready" && flat.tdee === 2600);
  const gain = realEnergy(weights(0.35), food(3000), today, 1800, 2800);
  assert.ok(gain.status === "ready" && gain.tdee === 2620); // 3000 − 385
});

test("мало данных — число не показываем", () => {
  assert.equal(realEnergy([], [], today, 1800, 2800).status, "collecting");
  assert.equal(realEnergy(weights(-0.5, [0, 21]), food(2200), today, 1800, 2800).status, "collecting"); // мало взвешиваний
  assert.equal(realEnergy(weights(-0.5, [12, 14, 16, 18, 21]), food(2200), today, 1800, 2800).status, "collecting"); // короткий срок
  const gaps = realEnergy(weights(-0.5), food(2200, 10), today, 1800, 2800);
  assert.ok(gaps.status === "collecting" && gaps.fullDays === 10 && gaps.needDays === 17);
});

test("неполные дни не занижают расход", () => {
  const mixed = food(2200).map((d, i) => (i % 7 === 0 ? { ...d, kcal: 400 } : d)); // 3 дня из 21 почти пустые
  const r = realEnergy(weights(0), mixed, today, 1800, 2800);
  assert.ok(r.status === "ready" && r.avgKcal === 2200 && r.days === 18);
});

test("неправдоподобный итог не предлагается", () => {
  assert.equal(realEnergy(weights(0), food(1300), today, 1800, 2800).status, "odd");
});

test("норма из расхода: цель и нижняя граница", () => {
  assert.equal(kcalFor(2750, "lose", "male"), 2340);
  assert.equal(kcalFor(2750, "maintain", "male"), 2750);
  assert.equal(kcalFor(1500, "lose", "male"), 1500);
});

test("калории под нужный темп", () => {
  assert.equal(kcalForRate(2750, -0.5, "male"), 2200);
  assert.equal(kcalForRate(2750, 0.2, "male"), 2970);
  assert.equal(kcalForRate(2000, -0.8, "male"), null); // ниже безопасной границы
});
