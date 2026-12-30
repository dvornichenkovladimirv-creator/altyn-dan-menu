import test from "node:test";
import assert from "node:assert/strict";
import { checkpoints, earliestDay, goalKcal, goalStatus, plannedKg } from "./goal.ts";

const plan = { startDay: "2026-12-27", startKg: 90, targetDay: "2027-03-07", targetKg: 85 }; // 70 дней, −0,5 кг в неделю

test("график ровный, за пределами срока — крайние значения", () => {
  assert.equal(plannedKg(plan, "2026-12-27"), 90);
  assert.equal(plannedKg(plan, "2027-01-31"), 87.5);
  assert.equal(plannedKg(plan, "2027-04-01"), 85);
  assert.equal(plannedKg(plan, "2026-12-01"), 90);
});

test("разумный срок: не быстрее 1 % в неделю вниз и 0,5 % вверх", () => {
  assert.equal(earliestDay(90, 85.5, "2026-12-27"), "2027-01-31"); // 4,5 кг по 0,9 = 5 недель
  assert.equal(earliestDay(80, 82, "2026-12-27"), "2027-01-31"); // 2 кг по 0,4 = 5 недель
});

test("состояние: по графику, впереди, отстаём, готово, срок вышел", () => {
  const mid = "2027-01-31";
  assert.equal(goalStatus(plan, 87.6, mid).state, "on");
  assert.equal(goalStatus(plan, 86.8, mid).state, "ahead");
  const behind = goalStatus(plan, 88.5, mid);
  assert.equal(behind.state, "behind"); assert.equal(behind.gapKg, 1); assert.equal(behind.needPerWeek, -0.7);
  assert.equal(behind.tooFast, false); assert.equal(behind.percent, 30);
  assert.equal(goalStatus(plan, 89.9, mid).tooFast, true); // 4,9 кг за 5 недель — почти кило в неделю
  assert.equal(goalStatus(plan, 84.9, mid).state, "done");
  assert.equal(goalStatus(plan, 86, "2027-03-08").state, "late");
});

test("набор веса считается в другую сторону", () => {
  const up = { ...plan, startKg: 70, targetKg: 73 };
  assert.equal(goalStatus(up, 71.5, "2027-01-31").state, "on");
  assert.equal(goalStatus(up, 70.5, "2027-01-31").state, "behind");
  assert.equal(goalStatus(up, 73, "2027-01-31").state, "done");
});

test("контрольные точки", () => {
  const smooth = [{ day: "2026-12-27", kg: 90 }, { day: "2027-01-09", kg: 89 }, { day: "2027-01-23", kg: 88.9 }];
  const list = checkpoints(plan, smooth, "2027-01-30");
  assert.deepEqual(list.map((c) => c.day), ["2027-01-10", "2027-01-24", "2027-02-07", "2027-02-21", "2027-03-07"]);
  assert.deepEqual(list.map((c) => c.result), ["hit", "miss", "next", "future", "future"]);
  assert.equal(list[4].kg, 85);
  assert.equal(checkpoints(plan, [], "2027-01-30")[0].result, "unknown");
});

test("норма под срок: отстаём — меньше, опережаем — больше, цель взята — удержание", () => {
  const mid = "2027-01-31";
  const on = goalKcal(plan, 87.5, mid, 2750, "male"), behind = goalKcal(plan, 88.5, mid, 2750, "male"), ahead = goalKcal(plan, 86.5, mid, 2750, "male");
  assert.deepEqual([on.kcal, behind.kcal, ahead.kcal], [2200, 1980, 2420]);
  assert.deepEqual([on.state, behind.state, ahead.state], ["on", "behind", "ahead"]);
  assert.equal(goalKcal(plan, 84.9, mid, 2750, "male").kcal, 2750);
});

test("нереальный срок и голодная норма не предлагаются", () => {
  const mid = "2027-01-31";
  assert.deepEqual(goalKcal(plan, 89.9, mid, 2750, "male"), { state: "behind", gapKg: 2.4, kcal: null, low: false });
  assert.equal(goalKcal(plan, 86, "2027-03-08", 2750, "male").kcal, null);
  const low = goalKcal(plan, 88.5, mid, 2100, "male"); // 2100 − 770 меньше 1500
  assert.equal(low.kcal, null); assert.equal(low.low, true);
});
