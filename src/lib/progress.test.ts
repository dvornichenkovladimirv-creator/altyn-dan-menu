import test from "node:test";
import assert from "node:assert/strict";
import { nextTip, parsePlan } from "./progress.ts";

const s = (weight_kg: number | null, ...reps: number[]) => reps.map((r) => ({ reps: r, weight_kg, minutes: null, distance_km: null }));
const tip = (...a: Parameters<typeof nextTip>) => nextTip(...a)!;

test("разбор плана", () => {
  assert.deepEqual(parsePlan("3 × 8–10"), { sets: 3, min: 8, max: 10 });
  assert.deepEqual(parsePlan("3 × 5"), { sets: 3, min: 5, max: 5 });
  assert.deepEqual(parsePlan("3 × 10 на ногу"), { sets: 3, min: 10, max: 10 });
  assert.deepEqual(parsePlan("50"), { total: 50 });
  assert.deepEqual(parsePlan("15 повторов"), {});
  assert.deepEqual(parsePlan("3 × максимум"), {});
  assert.deepEqual(parsePlan(null), {});
});

test("верхняя граница во всех подходах — прибавляем вес", () => {
  assert.deepEqual(tip(s(80, 10, 10, 11), "3 × 8–10", 4).set, { weight_kg: 82.5, reps: 8 });
  assert.deepEqual(tip(s(7, 12, 12), null, 4).set, { weight_kg: 8, reps: 8 });
  // разминочные подходы не мешают
  assert.deepEqual(tip([...s(40, 5), ...s(80, 10, 10, 10)], "3 × 8–10", 4).set, { weight_kg: 82.5, reps: 8 });
});

test("не добрали повторы — тот же вес", () => {
  const t = tip(s(80, 10, 9, 8), "3 × 8–10", 4);
  assert.match(t.text, /80 кг.*9 вместо 8/);
  assert.equal(t.set, undefined);
  assert.match(tip(s(80, 10), "3 × 8–10", 4).text, /Повторите в 3 подходах/); // один подход — ещё не повод
});

test("слишком тяжело и после перерыва — снижаем", () => {
  assert.deepEqual(tip(s(100, 5, 4), "3 × 8–10", 4).set, { weight_kg: 90, reps: 8 });
  assert.deepEqual(tip(s(80, 10, 10), "3 × 8–10", 30).set, { weight_kg: 72.5, reps: 8 });
});

test("свой вес с общим числом повторов", () => {
  assert.match(tip(s(null, 20, 15), "50", 1).text, /35 из 50.*37/);
  assert.match(tip(s(null, 40, 10), "50", 1).text, /41 вместо 40/);
  assert.match(tip(s(0, 50), "50", 1).text, /за один подход/);
  assert.match(tip(s(null, 12, 10), "3 × максимум", 1).text, /лучший был 12/);
});

test("кардио и пустая история", () => {
  assert.match(tip([{ reps: null, weight_kg: null, minutes: 30, distance_km: 5 }], null, 3).text, /32 мин/);
  assert.equal(nextTip([], "3 × 8", 1), null);
});
