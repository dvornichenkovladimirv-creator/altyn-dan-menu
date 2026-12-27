import test from "node:test";
import assert from "node:assert/strict";
import { checkSet, cleanOp, waterWith, type Op } from "./ops.ts";

const id = "3f0c9c1e-0000-4000-8000-000000000001";
const water = (ml: number, day = "2026-12-27"): Op => ({ id, kind: "water", data: { day, ml } });

test("проверка подхода", () => {
  assert.deepEqual(checkSet(5, false, { reps: "10", weight_kg: "82,5" }), { data: { we: 5, reps: 10, weight_kg: 82.5, minutes: null, distance_km: null } });
  assert.deepEqual(checkSet(5, false, { reps: "50" }), { data: { we: 5, reps: 50, weight_kg: 0, minutes: null, distance_km: null } });
  assert.ok("error" in checkSet(5, false, { reps: "" }));
  assert.ok("error" in checkSet(5, false, { reps: "2,5" }));
  assert.ok("error" in checkSet(5, false, { reps: "10", weight_kg: "abc" }));
  assert.ok("error" in checkSet(0, false, { reps: "10" }));
  assert.ok("data" in checkSet(5, true, { minutes: "30", distance_km: "" }));
  assert.ok("error" in checkSet(5, true, { minutes: "0" }));
});

test("присланная запись приводится к известному виду", () => {
  assert.deepEqual(cleanOp({ id, kind: "set", data: { we: 5, reps: 10, weight_kg: 80, minutes: null, distance_km: null, user_id: "x" } }), { id, kind: "set", data: { we: 5, reps: 10, weight_kg: 80, minutes: null, distance_km: null } });
  assert.equal(cleanOp({ id: "1", kind: "water", data: { day: "2026-12-27", ml: 250 } }), null);
  assert.equal(cleanOp({ id, kind: "water", data: { day: "2026-12-27", ml: 9999 } }), null);
  assert.equal(cleanOp({ id, kind: "delete", data: {} }), null);
  assert.equal(cleanOp(null), null);
});

test("вода с неотправленными записями", () => {
  assert.equal(waterWith([water(250), water(500), water(250, "2026-12-26")], "2026-12-27", 1000), 1750);
  assert.equal(waterWith([water(-250), water(500)], "2026-12-27", 0), 500);
});

test("подход ежедневной тренировки", () => {
  const data = { day: "2026-12-28", item: 0, reps: 8, weight_kg: 0 };
  assert.deepEqual(cleanOp({ id, kind: "daily", data: { ...data, title: "x" } }), { id, kind: "daily", data });
  for (const bad of [{ item: -1 }, { item: 1.5 }, { reps: 0 }, { day: "завтра" }]) assert.equal(cleanOp({ id, kind: "daily", data: { ...data, ...bad } }), null);
});
