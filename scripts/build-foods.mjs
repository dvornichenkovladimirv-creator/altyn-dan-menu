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
  const [name, category, pattern, flag, near] = line.split("|");
  const re = new RegExp(`^${pattern}$`, "i");
  const hits = foods.filter((f) => re.test(f.description));
  if (hits.length !== 1) { problems.push(`${name}: совпадений ${hits.length} — ${pattern}`); continue; }
  const f = hits[0];
  const [kcal, protein, fat, carbs, sodium] = ["208", "203", "204", "205", "307"].map((n) => nutrient(f, n));
  // Клетчатка и сахар — часть углеводов: где углеводов нет, их тоже нет. Иначе пропуск в USDA остаётся пропуском.
  // Если указан близкий продукт (тот же, но варёный или другой сорт), берём долю в углеводах у него.
  const donor = near && foods.filter((x) => x.description === near);
  if (donor && donor.length !== 1) { problems.push(`${name}: близкий продукт не найден — ${near}`); continue; }
  const [fiber, sugar] = ["291", "269"].map((n) => {
    const own = nutrient(f, n) ?? (carbs === 0 ? 0 : null);
    if (own != null || !donor) return own;
    const share = nutrient(donor[0], n);
    return share == null ? null : Math.round((share / nutrient(donor[0], "205")) * carbs * 100) / 100;
  });
  // Соль на этикетках — это натрий × 2,5; в USDA натрий в миллиграммах.
  const salt = sodium == null ? null : Math.round(sodium * 2.5) / 1000;
  if ([kcal, protein, fat, carbs].some((v) => v == null)) { problems.push(`${name}: нет данных по БЖУ`); continue; }
  rows.push({ name, category, kcal, protein, fat, carbs, fiber, sugar, salt, halal: flag !== "N", source_ref: String(f.fdcId), source_name: f.description });
}

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
const names = new Set(rows.map((r) => r.name));
if (names.size !== rows.length) throw new Error("Повторяющиеся названия");

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const sql = `-- Сгенерировано scripts/build-foods.mjs из USDA FoodData Central, SR Legacy (04.2018). Не править вручную.
insert into public.foods (name, category, kcal, protein, fat, carbs, fiber, sugar, salt, halal, source, source_ref, source_name) values
${rows.map((r) => `(${q(r.name)}, ${q(r.category)}, ${r.kcal}, ${r.protein}, ${r.fat}, ${r.carbs}, ${r.fiber ?? "null"}, ${r.sugar ?? "null"}, ${r.salt ?? "null"}, ${r.halal}, 'usda_sr_legacy', ${q(r.source_ref)}, ${q(r.source_name)})`).join(",\n")}
on conflict (source, source_ref) where owner_id is null do update set
  name = excluded.name, category = excluded.category, kcal = excluded.kcal, protein = excluded.protein,
  fat = excluded.fat, carbs = excluded.carbs, fiber = excluded.fiber, sugar = excluded.sugar, salt = excluded.salt, halal = excluded.halal, source_name = excluded.source_name;
`;
const out = path.join(dir, "..", "supabase", "seed", "foods.sql");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, sql);
for (const k of ["fiber", "sugar", "salt"]) console.log(`нет ${k}:`, rows.filter((r) => r[k] == null).map((r) => `${r.name} (У ${r.carbs})`).join("; ") || "—");
console.log(`Готово: ${rows.length} продуктов -> ${path.relative(process.cwd(), out)}`);
