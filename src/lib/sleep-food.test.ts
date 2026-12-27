import test from "node:test";
import assert from "node:assert/strict";
import { sleepFoodNote } from "./sleep-food.ts";

test("связь сна и калорий показывается только при достаточных данных", () => {
  assert.equal(sleepFoodNote([{ minutes: 300, kcal: 2800 }, { minutes: 480, kcal: 2300 }]), null);
  assert.equal(sleepFoodNote([{ minutes: 300, kcal: 0 }, { minutes: 310, kcal: 2800 }, { minutes: 480, kcal: 2300 }, { minutes: 470, kcal: 2300 }]), null);
});

test("после коротких ночей больше, меньше или столько же", () => {
  const fine = [{ minutes: 480, kcal: 2300 }, { minutes: 450, kcal: 2200 }];
  assert.match(sleepFoodNote([{ minutes: 300, kcal: 2800 }, { minutes: 360, kcal: 2700 }, ...fine])!, /на 500 ккал больше/);
  assert.match(sleepFoodNote([{ minutes: 300, kcal: 1900 }, { minutes: 360, kcal: 2000 }, ...fine])!, /на 300 ккал меньше/);
  assert.match(sleepFoodNote([{ minutes: 300, kcal: 2250 }, { minutes: 360, kcal: 2300 }, ...fine])!, /примерно столько же/);
});
