import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { avatar } from "./avatar.ts";

test("уровень по доле жира и тренировкам", () => {
  assert.equal(avatar({ bodyFat: 36, weightKg: 100, heightCm: 180, workouts28: 0 })!.image, "/avatar/f1-m0.webp");
  assert.equal(avatar({ bodyFat: 27, weightKg: 95, heightCm: 180, workouts28: 0 })!.fat, 2);
  assert.equal(avatar({ bodyFat: 19.9, weightKg: 85, heightCm: 180, workouts28: 8 })!.image, "/avatar/f4-m1.webp");
  assert.equal(avatar({ bodyFat: 11, weightKg: 75, heightCm: 180, workouts28: 12 })!.image, "/avatar/f5-m1.webp");
});

test("без замеров берётся ИМТ, без веса и роста персонажа нет", () => {
  const a = avatar({ bodyFat: null, weightKg: 100, heightCm: 180, workouts28: 0 })!; // ИМТ 30,9
  assert.equal(a.basis, "bmi");
  assert.equal(a.fat, 2);
  assert.match(a.next!, /сбросить ещё 6,2 кг/);
  assert.equal(avatar({ bodyFat: null, weightKg: null, heightCm: 180, workouts28: 3 }), null);
});

test("подсказка о следующем уровне", () => {
  assert.match(avatar({ bodyFat: 23, weightKg: 85, heightCm: 180, workouts28: 5 })!.next!, /до 19,9 %.*8 тренировок за 4 недели \(сейчас 5\)/);
  assert.equal(avatar({ bodyFat: 10, weightKg: 75, heightCm: 180, workouts28: 9 })!.next, null);
});

test("для каждого состояния есть картинка", () => {
  for (const f of [1, 2, 3, 4, 5]) for (const m of [0, 1]) assert.ok(fs.existsSync(`public/avatar/f${f}-m${m}.webp`), `f${f}-m${m}`);
});
