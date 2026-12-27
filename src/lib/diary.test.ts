import test from "node:test";
import assert from "node:assert/strict";
import { frequent, portionsOf, rescale, step, type DiaryEntry } from "./diary.ts";

const egg: DiaryEntry = { grams: 55, servings: null, base_amount: null, kcal: 86.4, protein: 7, fat: 6, carbs: 0.4 };
const plov: DiaryEntry = { grams: null, servings: 1, base_amount: null, kcal: 620, protein: 30, fat: 22, carbs: 70 };

test("ещё одно яйцо: граммы и БЖУ удваиваются, порция запоминается", () => {
  const two = step(egg, 1)!;
  assert.deepEqual(two, { grams: 110, servings: null, base_amount: 55, kcal: 172.8, protein: 14, fat: 12, carbs: 0.8 });
  const three = step({ ...egg, ...two }, 1)!;
  assert.equal(three.grams, 165);
  assert.equal(three.kcal, 259.2);
  assert.equal(portionsOf({ ...egg, ...three }), 3);
});

test("убавить можно только до одной порции", () => {
  const two = { ...egg, ...step(egg, 1)! };
  assert.equal(step(two, -1)!.grams, 55);
  assert.equal(step(egg, -1), null);
});

test("блюдо шагает порциями", () => {
  const more = step(plov, 1)!;
  assert.equal(more.servings, 2);
  assert.equal(more.grams, null);
  assert.equal(more.kcal, 1240);
});

test("точное количество и границы", () => {
  const e = rescale(egg, 60)!;
  assert.equal(e.grams, 60);
  assert.equal(e.kcal, 94.3);
  assert.equal(e.base_amount, 55);
  assert.equal(rescale(egg, 0), null);
  assert.equal(rescale(egg, 6000), null);
  assert.equal(rescale(plov, 21), null);
  assert.equal(rescale(egg, Number.NaN), null);
});

test("часто едите: по числу записей, с обычной порцией", () => {
  const rows = [
    { food_id: 1, grams: 55, base_amount: null }, { food_id: 1, grams: 110, base_amount: 55 }, { food_id: 1, grams: 60, base_amount: null },
    { food_id: 2, grams: 200, base_amount: null }, { food_id: 2, grams: 200, base_amount: null },
    { food_id: 3, grams: 30, base_amount: null },
    { food_id: 4, grams: null, base_amount: null },
  ];
  assert.deepEqual(frequent(rows), [{ food_id: 1, times: 3, grams: 55 }, { food_id: 2, times: 2, grams: 200 }]);
  assert.equal(frequent(rows, 1).length, 1);
  assert.deepEqual(frequent([]), []);
});
