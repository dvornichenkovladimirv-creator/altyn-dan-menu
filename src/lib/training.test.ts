import test from "node:test";
import assert from "node:assert/strict";
import { best1rm, estimate1rm, formatSet, volume } from "./training.ts";

const s = (reps: number | null, weight_kg: number | null, minutes: number | null = null, distance_km: number | null = null) =>
  ({ reps, weight_kg, minutes, distance_km });

test("разовый максимум по Эпли", () => {
  assert.equal(estimate1rm(100, 1), 100);
  assert.equal(estimate1rm(60, 10), 80);
  assert.equal(estimate1rm(60, 15), null, "больше 12 повторов не оцениваем");
  assert.equal(estimate1rm(0, 10), null, "без веса не оцениваем");
});

test("тоннаж и лучший подход", () => {
  const sets = [s(10, 60), s(8, 65), s(12, null), s(null, null, 20, 3)];
  assert.equal(volume(sets), 600 + 520);
  assert.equal(best1rm(sets), 82.3);
  assert.equal(best1rm([s(20, 40)]), null);
});

test("запись подхода текстом", () => {
  assert.equal(formatSet(s(8, 62.5)), "62,5 × 8");
  assert.equal(formatSet(s(15, 0)), "15 повт.");
  assert.equal(formatSet(s(null, null, 30, 5.25)), "30 мин · 5,25 км");
  assert.equal(formatSet(s(null, null, 2)), "2 мин");
});
