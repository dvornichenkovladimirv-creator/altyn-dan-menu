import test from "node:test";
import assert from "node:assert/strict";
import { mergeRows, per100, perServing } from "./my-dish.ts";

const egg = { food_id: 1, name: "Яйцо", grams: 110, kcal: 143, protein: 12.6, fat: 9.5, carbs: 0.7 };

test("запись из фото превращается в продукт на 100 г", () => {
  assert.deepEqual(per100({ title: "Плов", grams: 250, kcal: 500, protein: 20, fat: 15, carbs: 70, fiber: 5, salt: 2.5 }), { food_id: null, name: "Плов", grams: 250, kcal: 200, protein: 8, fat: 6, carbs: 28, fiber: 2, sugar: null, salt: 1 });
  assert.equal(per100({ title: "Плов", grams: 0, kcal: 500, protein: 20, fat: 15, carbs: 70 }), null);
  assert.equal(per100({ title: "Масло", grams: 1, kcal: 99, protein: 0, fat: 2, carbs: 0 })!.kcal, 950); // не выходим за границы базы
});

test("одинаковые продукты складываются, разные остаются", () => {
  const noId = { ...egg, food_id: null, name: "Соус" };
  const rows = mergeRows([egg, { ...egg, grams: 55 }, noId, { ...noId, name: "соус", grams: 10 }, { ...noId, kcal: 300 }]);
  assert.deepEqual(rows.map((r) => r.grams), [165, 120, 110]);
  assert.equal(egg.grams, 110);
});

test("итог на порцию", () => {
  assert.deepEqual(perServing([egg, { food_id: 2, name: "Хлеб", grams: 60, kcal: 250, protein: 8, fat: 3, carbs: 48 }], 2), { kcal: 154, protein: 9.3, fat: 6.1, carbs: 14.8 });
  assert.equal(perServing([], 1).kcal, 0);
});
