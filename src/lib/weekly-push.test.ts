import test from "node:test";
import assert from "node:assert/strict";
import { weeklyBody } from "../../supabase/functions/reminders/weekly.ts";

const plain = (s: string | null) => s?.replace(/\s/g, " ");
const base = { kcalByDay: [], weights: [], sleepMinutes: [], workouts: 0, weekStart: "2026-12-21" };

test("итог недели собирается из того, что записано", () => {
  const full = weeklyBody({
    ...base, kcalByDay: [2200, 2300, 2250, 2100, 2400], sleepMinutes: [420, 450], workouts: 5,
    weights: [{ day: "2026-12-15", kg: 90 }, { day: "2026-12-19", kg: 89.8 }, { day: "2026-12-22", kg: 89.5 }, { day: "2026-12-27", kg: 89.3 }],
  });
  assert.equal(plain(full), "Вес −0,5 кг · 2 250 ккал в день · сон 7 ч 15 мин · тренировок: 5");
  assert.equal(plain(weeklyBody({ ...base, kcalByDay: [2000], workouts: 1 })), "2 000 ккал в день (дней с записями: 1) · тренировок: 1");
});

test("пустая неделя уведомления не даёт, один вес сравнения не даёт", () => {
  assert.equal(weeklyBody(base), null);
  assert.equal(weeklyBody({ ...base, weights: [{ day: "2026-12-22", kg: 90 }], workouts: 2 }), "Тренировок: 2");
});
