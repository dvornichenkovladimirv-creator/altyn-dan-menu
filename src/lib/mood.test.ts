import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { mood } from "./mood.ts";

test("настроение персонажа по калориям", () => {
  assert.equal(mood(0, 2300, true).image, "neutral");
  assert.match(mood(0, 2300, false).text, /записей о еде нет/);
  assert.equal(mood(800, 2300, true).image, "neutral");
  assert.equal(mood(1500, 2300, true).image, "happy");
  assert.match(mood(2300, 2300, true).text, /в норме/);
  assert.equal(mood(2500, 2300, true).image, "happy"); // +8,7 % — ещё не перебор
  const over = mood(2800, 2300, true);
  assert.equal(over.image, "worried");
  assert.match(over.text, /на 22 %/);
});

test("картинки настроений на месте", () => {
  for (const n of ["happy", "neutral", "worried"]) assert.ok(fs.existsSync(`public/mood/${n}.webp`));
});
