import test from "node:test";
import assert from "node:assert/strict";
import { daysWord, streak, waterGoal } from "./habits.ts";

test("серия привычки: считается подряд, сегодняшний пропуск её не рвёт", () => {
  assert.equal(streak("build", ["2026-12-23", "2026-12-24", "2026-12-25"], "2026-12-25", "2026-12-01"), 3);
  assert.equal(streak("build", ["2026-12-23", "2026-12-24"], "2026-12-25", "2026-12-01"), 2);
  assert.equal(streak("build", ["2026-12-21", "2026-12-23"], "2026-12-25", "2026-12-01"), 0);
  assert.equal(streak("build", ["2026-12-20", "2026-12-24", "2026-12-25"], "2026-12-25", "2026-12-01"), 2);
  assert.equal(streak("build", [], "2026-12-25", "2026-12-01"), 0);
});

test("отказ от привычки: дни без срыва", () => {
  assert.equal(streak("quit", [], "2026-12-25", "2026-12-20"), 5);
  assert.equal(streak("quit", ["2026-12-22"], "2026-12-25", "2026-12-01"), 3);
  assert.equal(streak("quit", ["2026-12-25"], "2026-12-25", "2026-12-01"), 0);
  assert.equal(streak("quit", [], "2026-12-25", "2026-12-25"), 0);
});

test("склонение слова «день»", () => {
  assert.deepEqual([1, 2, 5, 11, 12, 21, 22, 25, 111].map(daysWord), ["день", "дня", "дней", "дней", "дней", "день", "дня", "дней", "дней"]);
});

test("ориентир по воде", () => {
  assert.equal(waterGoal(80), 2500);
  assert.equal(waterGoal(40), 1500);
  assert.equal(waterGoal(160), 4000);
  assert.equal(waterGoal(null), 2000);
});
