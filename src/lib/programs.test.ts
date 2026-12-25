import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PROGRAMS } from "./programs.ts";
import { GUIDES } from "./exercise-guide.ts";

const catalog = new Set(
  [...fs.readFileSync(new URL("../../supabase/seed/exercises.sql", import.meta.url), "utf8").matchAll(/'([^'|]+)\|[^'|]+\|(?:strength|cardio)'/g)].map((m) => m[1]),
);

test("справочник прочитан", () => assert.equal(catalog.size, 54));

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
