import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { duration, formatSleep, isTime, stats, verdict } from "./sleep.ts";

test("длительность сна через полночь и в пределах суток", () => {
  assert.equal(duration("23:30", "07:00"), 450);
  assert.equal(duration("00:45", "08:15"), 450);
  assert.equal(duration("22:00:00", "06:00:00"), 480);
  assert.equal(duration("07:00", "07:00"), 0);
  assert.equal(formatSleep(450), "7 ч 30 мин");
  assert.equal(formatSleep(480), "8 ч");
  assert.ok(isTime("23:05") && isTime("07:00:00") && !isTime("24:00") && !isTime("7:00"));
});

test("оценка ночи", () => {
  assert.equal(verdict(300, null).image, "tired");
  assert.match(verdict(400, 4).text, /Чуть меньше нормы/);
  assert.equal(verdict(480, 5).image, "rested");
  assert.equal(verdict(480, 2).image, "tired");
  assert.match(verdict(600, 4).text, /Дольше обычного/);
});

test("сводка: среднее, норма и регулярность отбоя", () => {
  const steady = stats([
    { day: "2026-12-24", bed_time: "23:30", minutes: 450, quality: 4 },
    { day: "2026-12-25", bed_time: "00:10", minutes: 430, quality: 3 },
    { day: "2026-12-26", bed_time: "23:50", minutes: 470, quality: null },
  ])!;
  assert.equal(steady.avgMinutes, 450);
  assert.equal(steady.avgQuality, 3.5);
  assert.equal(steady.inNorm, 3);
  assert.equal(steady.avgBed, "23:50");
  assert.ok(steady.regular, `разброс ${steady.bedSpread}`);

  const chaotic = stats([
    { day: "2026-12-24", bed_time: "21:30", minutes: 540, quality: null },
    { day: "2026-12-25", bed_time: "02:30", minutes: 300, quality: null },
    { day: "2026-12-26", bed_time: "23:00", minutes: 420, quality: null },
  ])!;
  assert.ok(!chaotic.regular);
  assert.equal(chaotic.inNorm, 2);
  assert.equal(stats([]), null);
});

test("картинки сна на месте", () => {
  for (const n of ["rested", "tired", "night"]) assert.ok(fs.existsSync(`public/sleep/${n}.webp`));
});
