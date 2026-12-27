import test from "node:test";
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { ageOn, average, bmi, labLines, sumByDay, weightStats, type LabRow } from "./report.ts";
import { buildXlsx } from "./xlsx.ts";
import { fetchAll } from "./fetch-all.ts";

test("возраст, ИМТ, вес", () => {
  assert.equal(ageOn("1990-06-01", "2026-05-31"), 35);
  assert.equal(ageOn("1990-06-01", "2026-06-01"), 36);
  assert.equal(bmi(81, 180), 25);
  assert.equal(bmi(81, 0), null);
  assert.equal(weightStats([]), null);
  const s = weightStats([{ day: "2026-12-01", kg: 90 }, { day: "2026-12-10", kg: 90.6 }, { day: "2026-12-20", kg: 88.7 }])!;
  assert.deepEqual([s.change, s.min, s.max, s.count], [-1.3, 88.7, 90.6, 3]);
});

test("средние считаются только по дням с записями", () => {
  const days = sumByDay([{ day: "a", kcal: 500, protein: 20 }, { day: "a", kcal: 700, protein: 30 }, { day: "b", kcal: 2000, protein: 100 }], ["kcal", "protein"]);
  assert.deepEqual(days, [[1200, 50], [2000, 100]]);
  assert.equal(average(days.map((d) => d[0])), 1600);
  assert.equal(average([]), null);
});

test("анализы: последнее и прошлое значение, сначала вне референса", () => {
  const row = (name: string, day: string, value: number, high: number): LabRow => ({ name, name_key: name.toLowerCase(), value, value_text: null, unit: "ммоль/л", ref_low: null, ref_high: high, ref_text: null, day });
  const lines = labLines([row("АЛТ", "2026-01-01", 20, 40), row("Холестерин", "2026-01-01", 5, 5.2), row("Холестерин", "2026-06-01", 6, 5.2)]);
  assert.deepEqual(lines.map((l) => [l.latest.name, l.latest.value, l.previous?.value ?? null, l.status]), [["Холестерин", 6, 5, "high"], ["АЛТ", 20, null, "normal"]]);
});

test("книга Excel: листы, экранирование, числа остаются числами", () => {
  const files = unzipSync(buildXlsx([{ name: "Вес", head: ["День", "Кг"], rows: [["2026-12-01", 90.5], ["<&\"", null]] }, { name: "a/b", head: ["x"], rows: [] }]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.match(sheet, /<c r="B2"><v>90.5<\/v><\/c>/);
  assert.match(sheet, /&lt;&amp;&quot;/);
  assert.match(strFromU8(files["xl/workbook.xml"]), /name="a b"/);
});

test("постраничное чтение собирает всё и не глотает ошибку", async () => {
  const all = Array.from({ length: 2300 }, (_, i) => i);
  assert.equal((await fetchAll<number>(async (a, b) => ({ data: all.slice(a, b + 1), error: null }))).length, 2300);
  await assert.rejects(fetchAll(async () => ({ data: null, error: { message: "нет связи" } })), /нет связи/);
});
