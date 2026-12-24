// Собирает общую базу продуктов из USDA SR Legacy (общественное достояние).
// Запуск: node scripts/build-foods.mjs <путь к FoodData_Central_sr_legacy_food_json_2018-04.json>
// Числа берутся только из файла USDA; русские названия — из scripts/foods-map.txt.
import fs from "node:fs";
import path from "node:path";

const dir = path.dirname(new URL(import.meta.url).pathname);
const src = process.argv[2];
if (!src) throw new Error("Укажите путь к JSON-файлу USDA SR Legacy");

const foods = JSON.parse(fs.readFileSync(src, "utf8")).SRLegacyFoods;
const nutrient = (f, num) => f.foodNutrients.find((n) => n.nutrient.number === num)?.amount;

const lines = fs.readFileSync(path.join(dir, "foods-map.txt"), "utf8")
  .split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));

const rows = [];
const problems = [];
for (const line of lines) {
  const [name, category, pattern, flag] = line.split("|");
  const re = new RegExp(`^${pattern}$`, "i");
  const hits = foods.filter((f) => re.test(f.description));
  if (hits.length !== 1) { problems.push(`${name}: совпадений ${hits.length} — ${pattern}`); continue; }
  const f = hits[0];
  const [kcal, protein, fat, carbs, fiber] = ["208", "203", "204", "205", "291"].map((n) => nutrient(f, n));
  if ([kcal, protein, fat, carbs].some((v) => v == null)) { problems.push(`${name}: нет данных по БЖУ`); continue; }
  rows.push({ name, category, kcal, protein, fat, carbs, fiber: fiber ?? null, halal: flag !== "N", source_ref: String(f.fdcId), source_name: f.description });
}

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
const names = new Set(rows.map((r) => r.name));
if (names.size !== rows.length) throw new Error("Повторяющиеся названия");

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const sql = `-- Сгенерировано scripts/build-foods.mjs из USDA FoodData Central, SR Legacy (04.2018). Не править вручную.
insert into public.foods (name, category, kcal, protein, fat, carbs, fiber, halal, source, source_ref, source_name) values
${rows.map((r) => `(${q(r.name)}, ${q(r.category)}, ${r.kcal}, ${r.protein}, ${r.fat}, ${r.carbs}, ${r.fiber ?? "null"}, ${r.halal}, 'usda_sr_legacy', ${q(r.source_ref)}, ${q(r.source_name)})`).join(",\n")}
on conflict (source, source_ref) where owner_id is null do update set
  name = excluded.name, category = excluded.category, kcal = excluded.kcal, protein = excluded.protein,
  fat = excluded.fat, carbs = excluded.carbs, fiber = excluded.fiber, halal = excluded.halal, source_name = excluded.source_name;
`;
const out = path.join(dir, "..", "supabase", "seed", "foods.sql");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, sql);
console.log(`Готово: ${rows.length} продуктов -> ${path.relative(process.cwd(), out)}`);
