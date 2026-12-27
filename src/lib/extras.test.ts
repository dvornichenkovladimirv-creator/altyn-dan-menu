import test from "node:test";
import assert from "node:assert/strict";
import { averageExtra, extrasOf, showTotal, sumExtras } from "./extras.ts";

test("нет данных — это не ноль", () => {
  assert.deepEqual(extrasOf({ fiber: "2.5", sugar: null }), { fiber: 2.5, sugar: null, salt: null });
  const t = sumExtras([{ fiber: 10, sugar: 0, salt: 1.25 }, { fiber: null, sugar: 4, salt: 0.4 }]);
  assert.deepEqual(t.fiber, { sum: 10, full: false });
  assert.deepEqual(t.sugar, { sum: 4, full: true });
  assert.equal(showTotal("fiber", t.fiber), "от 10 г");
  assert.equal(showTotal("sugar", t.sugar), "4 г");
  assert.equal(showTotal("salt", { sum: 1.65, full: true }), "от 1,7 г");
  assert.equal(showTotal("sugar", sumExtras([{}]).sugar), "нет данных");
});

test("в средние попадают дни, где данные есть почти на всю еду", () => {
  const rows = [
    { day: "2026-12-01", kcal: 1800, fiber: 20 }, { day: "2026-12-01", kcal: 200, fiber: null },
    { day: "2026-12-02", kcal: 500, fiber: 5 }, { day: "2026-12-02", kcal: 1500, fiber: null },
  ];
  assert.deepEqual(averageExtra(rows, "fiber"), { value: 20, days: 1 });
  assert.equal(averageExtra(rows, "salt"), null);
});
