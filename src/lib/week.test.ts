import test from "node:test";
import assert from "node:assert/strict";
import { summarize } from "./week.ts";

const d = (kcal: number[], water: number[] = []) => kcal.map((k, i) => ({ day: `2026-12-${19 + i}`, kcal: k, water: water[i] ?? 0 }));

test("мало записей — без выводов", () => {
  const s = summarize(d([2000, 0, 0, 2100, 0, 0, 0]), 2300, 1, null, "lose");
  assert.equal(s.loggedDays, 2);
  assert.match(s.verdict, /рано/);
});

test("среднее считается только по дням с записями", () => {
  const s = summarize(d([2300, 0, 2300, 2300, 0, 2300, 2300], [2000, 0, 3000]), 2300, 3, -0.6, "lose");
  assert.equal(s.avgKcal, 2300);
  assert.equal(s.avgWater, 2500);
  assert.match(s.verdict, /на уровне нормы/);
  assert.match(s.verdict, /движется к цели/);
});

test("перебор и вес не к цели", () => {
  const s = summarize(d([2800, 2800, 2800, 2800, 0, 0, 0]), 2300, 0, 0.4, "lose");
  assert.match(s.verdict, /на 22 % выше/);
  assert.match(s.verdict, /пока не движется/);
});

test("удержание веса: сильное изменение отмечается", () => {
  assert.match(summarize(d([2300, 2300, 2300, 2300]), 2300, 0, -1.2, "maintain").verdict, /проверьте норму/);
  assert.doesNotMatch(summarize(d([2300, 2300, 2300, 2300]), 2300, 0, null, "maintain").verdict, /Вес/);
});
