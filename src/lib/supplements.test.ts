import { test } from "node:test";
import assert from "node:assert/strict";
import { PRESETS, isSlot, takenOf } from "./supplements.ts";

test("время приёма: только три значения", () => {
  assert.ok(isSlot("morning") && isSlot("evening"));
  for (const v of ["night", "toString", null, 1]) assert.ok(!isSlot(v));
});

test("дни до начала приёма не считаются пропуском", () => {
  const days = ["2027-01-01", "2027-01-02", "2027-01-03"];
  assert.deepEqual(takenOf(["2027-01-02"], "2027-01-02", days), { taken: 1, of: 2 });
  assert.deepEqual(takenOf([], "2027-01-04", days), { taken: 0, of: 0 });
});

test("показатели из бланка находятся по названию", () => {
  const lab = (t: string) => PRESETS.find((p) => p.title === t)!.lab!;
  for (const n of ["Витамин D", "Витамин Д (25-OH)", "25-OH витамин D", "25(OH)D"]) assert.ok(lab("Витамин D").test(n), n);
  for (const n of ["Витамин B12", "Витамин ДНК", "ТТГ"]) assert.ok(!lab("Витамин D").test(n), n);
  assert.ok(lab("Магний").test("Магний в сыворотке") && lab("Цинк").test("Цинк"));
});
