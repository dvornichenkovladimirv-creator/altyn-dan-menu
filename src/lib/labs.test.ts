import test from "node:test";
import assert from "node:assert/strict";
import { formatRef, labStatus, parseLabNumber, parseRef } from "./labs.ts";

test("числа с бланка", () => {
  assert.equal(parseLabNumber("5,4"), 5.4);
  assert.equal(parseLabNumber(" 1 250 "), 1250);
  assert.equal(parseLabNumber("-0.5"), -0.5);
  assert.equal(parseLabNumber("<0,5"), null);
  assert.equal(parseLabNumber("отрицательно"), null);
  assert.equal(parseLabNumber(""), null);
  assert.equal(parseLabNumber("5.4 ммоль"), null);
});

test("референсы разных видов", () => {
  assert.deepEqual(parseRef("3,9 - 6,1"), { low: 3.9, high: 6.1 });
  assert.deepEqual(parseRef("130–160 г/л"), { low: 130, high: 160 });
  assert.deepEqual(parseRef("< 5,2"), { low: null, high: 5.2 });
  assert.deepEqual(parseRef("до 40"), { low: null, high: 40 });
  assert.deepEqual(parseRef("> 1,0"), { low: 1, high: null });
  assert.deepEqual(parseRef("не менее 30"), { low: 30, high: null });
  assert.deepEqual(parseRef("отрицательно"), { low: null, high: null });
});

test("сравнение с референсом", () => {
  assert.equal(labStatus(5, 3.9, 6.1), "normal");
  assert.equal(labStatus(3.9, 3.9, 6.1), "normal", "граница включена");
  assert.equal(labStatus(6.2, 3.9, 6.1), "high");
  assert.equal(labStatus(3.8, 3.9, 6.1), "low");
  assert.equal(labStatus(6, null, 5.2), "high");
  assert.equal(labStatus(0.9, 1, null), "low");
  assert.equal(labStatus(5, null, null), "unknown", "без референса не оцениваем");
  assert.equal(labStatus(null, 1, 2), "unknown");
});

test("вывод референса", () => {
  assert.equal(formatRef(3.9, 6.1, null), "3,9 – 6,1");
  assert.equal(formatRef(null, 5.2, null), "до 5,2");
  assert.equal(formatRef(null, null, "отрицательно"), "отрицательно");
});
