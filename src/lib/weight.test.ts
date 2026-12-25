import test from "node:test";
import assert from "node:assert/strict";
import { changeOver, trend, weeklyRate, weeksToTarget, type WeightPoint } from "./weight.ts";

const series = (start: string, values: number[], step = 1): WeightPoint[] =>
  values.map((kg, i) => {
    const d = new Date(`${start}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i * step);
    return { day: d.toISOString().slice(0, 10), kg };
  });

test("тренд начинается с первого значения и сглаживает скачок", () => {
  const t = trend(series("2026-12-01", [80, 80, 82, 80]));
  assert.equal(t[0], 80);
  assert.ok(t[2] > 80 && t[2] < 80.6, `скачок сглажен: ${t[2]}`);
});

test("после длинного разрыва тренд сильнее тянется к новому значению", () => {
  const daily = trend(series("2026-12-01", [80, 78]));
  const gap = trend(series("2026-12-01", [80, 78], 20));
  assert.ok(gap[1] < daily[1]);
});

test("скорость: ровное снижение на 0,1 кг в день даёт -0,7 кг в неделю", () => {
  const pts = series("2026-12-01", Array.from({ length: 15 }, (_, i) => 80 - i * 0.1));
  assert.ok(Math.abs(weeklyRate(pts)! + 0.7) < 1e-6);
});

test("скорость не считается по малому числу записей или короткому периоду", () => {
  assert.equal(weeklyRate(series("2026-12-01", [80, 79.8])), null);
  assert.equal(weeklyRate(series("2026-12-01", [80, 79.9, 79.8, 79.7])), null);
});

test("прогноз до цели", () => {
  assert.equal(weeksToTarget(80, 75, -0.5), 10);
  assert.equal(weeksToTarget(80, 75, 0.3), null, "вес растёт, цель ниже");
  assert.equal(weeksToTarget(80, 75, -0.01), null, "движения почти нет");
  assert.equal(weeksToTarget(75, 75, -0.5), 0);
  assert.equal(weeksToTarget(80, 75, null), null);
});

test("изменение за период берёт запись не позже начала периода", () => {
  const pts = series("2026-12-01", [80, 79.5, 79, 78.6, 78.2, 78, 77.9, 77.5]);
  assert.equal(changeOver(pts, 7), -2.5);
  assert.equal(changeOver(pts, 30), null, "за 30 дней данных нет");
});
