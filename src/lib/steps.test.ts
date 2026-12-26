import test from "node:test";
import assert from "node:assert/strict";
import { stepsByDay, stepsNote } from "./steps.ts";

test("шаги суммируются по дням, пустые дни равны нулю", () => {
  const days = ["2026-12-24", "2026-12-25", "2026-12-26"];
  const out = stepsByDay([{ day: "2026-12-26", steps: 3000 }, { day: "2026-12-26", steps: 2500 }, { day: "2026-12-24", steps: 9100 }, { day: "2026-12-20", steps: 500 }], days);
  assert.deepEqual(out.map((d) => d.steps), [9100, 0, 5500]);
});

test("подсказка по шагам", () => {
  assert.match(stepsNote(8200), /пройден/);
  assert.match(stepsNote(5000), /3\s000 шагов — это около 30 минут/);
  assert.match(stepsNote(7900), /около 5 минут/);
});
