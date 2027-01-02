import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PROGRAMS } from "./programs.ts";
import { GUIDES } from "./exercise-guide.ts";

const catalog = new Set(
  [...fs.readFileSync(new URL("../../supabase/seed/exercises.sql", import.meta.url), "utf8").matchAll(/'([^'|]+)\|[^'|]+\|(?:strength|cardio)'/g)].map((m) => m[1]),
);

test("справочник прочитан", () => assert.equal(catalog.size, 60));

test("у каждого упражнения справочника есть техника, и наоборот", () => {
  for (const name of catalog) assert.ok(GUIDES[name], `нет техники: ${name}`);
  for (const name of Object.keys(GUIDES)) assert.ok(catalog.has(name), `техника для неизвестного упражнения: ${name}`);
});

test("картинки техники существуют на диске", () => {
  for (const [name, guide] of Object.entries(GUIDES))
    if (guide.image) assert.ok(fs.existsSync(new URL(`../../public/exercises/${guide.image}.webp`, import.meta.url)), `нет файла для: ${name}`);
});

test("программы ссылаются только на упражнения из справочника", () => {
  for (const p of PROGRAMS) for (const d of p.days) for (const i of d.items) assert.ok(catalog.has(i.exercise), `${p.slug}: ${i.exercise}`);
  assert.equal(new Set(PROGRAMS.map((p) => p.slug)).size, PROGRAMS.length);
});

test("у каждого упражнения, кроме статичных, есть кадры середины и конца движения", async () => {
  const fs = await import("node:fs");
  const { GUIDES } = await import("./exercise-guide.ts");
  for (const g of Object.values(GUIDES)) {
    if (g.image && g.image !== "plank") for (const k of ["m", "b"]) assert.ok(fs.existsSync(`public/exercises/${g.image}-${k}.webp`), `${g.image}-${k}`);
  }
});

test("для каждого упражнения из списка видео есть ролик и кадр-заставка", async () => {
  const fs = await import("node:fs");
  const { VIDEO } = await import("./exercise-video.ts");
  for (const name of VIDEO) {
    assert.ok(fs.existsSync(`public/exercises/${name}.mp4`), `${name}.mp4`);
    assert.ok(fs.existsSync(`public/exercises/${name}.webp`), `${name}.webp`);
    assert.ok(fs.statSync(`public/exercises/${name}.mp4`).size <= 450 * 1024, `${name}.mp4 тяжелее 450 КБ`);
  }
});

test("у каждого ролика персонажа из списка есть файл не тяжелее 500 КБ", async () => {
  const fs = await import("node:fs");
  const { CLIPS } = await import("./character-clips.ts");
  for (const name of CLIPS) {
    assert.ok(["water", "sleep-down", "sleep-up", "weigh"].includes(name), name);
    assert.ok(fs.existsSync(`public/clips/${name}.mp4`), `${name}.mp4`);
    assert.ok(fs.statSync(`public/clips/${name}.mp4`).size <= 500 * 1024, `${name}.mp4 тяжелее 500 КБ`);
  }
});

test("серия ежедневной тренировки", async () => {
  const { dailyStreak, DAILY_SLUG, PROGRAMS } = await import("./programs.ts");
  const { shiftDay } = await import("./dates.ts");
  assert.ok(PROGRAMS.some((p) => p.slug === DAILY_SLUG));
  assert.equal(dailyStreak(["2026-12-24", "2026-12-25", "2026-12-26"], "2026-12-26", shiftDay), 3);
  assert.equal(dailyStreak(["2026-12-24", "2026-12-25"], "2026-12-26", shiftDay), 2); // сегодня ещё не сделана
  assert.equal(dailyStreak(["2026-12-22", "2026-12-24"], "2026-12-26", shiftDay), 0);
  assert.equal(dailyStreak([], "2026-12-26", shiftDay), 0);
});

test("повторы из плана для заполнения формы", async () => {
  const { planReps } = await import("./programs.ts");
  assert.equal(planReps("6–7 · без отдыха"), 6);
  assert.equal(planReps("15 повторов"), 15);
  assert.equal(planReps("10 на ногу"), 10);
  for (const p of ["30 с", "5 мин разминка", "3 × 8–10", "максимум", null]) assert.equal(planReps(p), null);
});

test("замена ежедневной: среда и суббота, обе тренировки идут в серию", async () => {
  const { isSwapDay, STREAK_TITLES } = await import("./programs.ts");
  const week = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"]; // пн–вс
  assert.deepEqual(week.map(isSwapDay), [false, false, true, false, false, true, false]);
  assert.deepEqual(STREAK_TITLES, ["Тренировка на площадке", "Площадка за 20 минут"]);
});
