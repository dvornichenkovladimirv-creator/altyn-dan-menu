// Собирает supabase/seed/recipes.sql из scripts/recipes.txt.
// Запуск: node scripts/build-recipes.mjs. Проверяет, что каждый ингредиент есть в scripts/foods-map.txt.
import fs from "node:fs";
import path from "node:path";

const dir = path.dirname(new URL(import.meta.url).pathname);
const read = (f) => fs.readFileSync(path.join(dir, f), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
const foods = new Set(read("foods-map.txt").map((l) => l.split("|")[0]));
// Фото указывается, только если файл уже лежит в public/dishes: иначе карточка показывает заглушку.
const hasPhoto = (slug) => fs.existsSync(path.join(dir, "..", "public", "dishes", `${slug}.webp`));
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

const recipes = [], ingredients = [], problems = [];
for (const line of read("recipes.txt")) {
  const [slug, title, meal, servings, minutes, description, steps, items] = line.split("|");
  if (!["breakfast", "lunch", "dinner", "snack"].includes(meal)) problems.push(`${slug}: неизвестный приём пищи ${meal}`);
  recipes.push(`(${q(slug)}, ${q(title)}, ${q(meal)}, ${Number(servings)}, ${Number(minutes)}, ${q(description)}, array[${steps.split(";;").map(q).join(", ")}], ${hasPhoto(slug) ? q(slug + ".webp") : "null"})`);
  items.split(";;").forEach((item, i) => {
    const [food, grams] = item.split("=");
    if (!foods.has(food)) problems.push(`${slug}: нет продукта «${food}»`);
    if (!(Number(grams) > 0)) problems.push(`${slug}: неверный вес у «${food}»`);
    ingredients.push(`(${q(slug)}, ${q(food)}, ${Number(grams)}, ${i + 1})`);
  });
}
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

const sql = `-- Сгенерировано scripts/build-recipes.mjs из scripts/recipes.txt. Не править вручную.
-- Выполнять после supabase/seed/foods.sql.
insert into public.recipes (owner_id, slug, title, meal, servings, cook_minutes, description, steps, photo_path)
select null, v.* from (values
${recipes.join(",\n")}
) as v(slug, title, meal, servings, cook_minutes, description, steps, photo_path)
on conflict (slug) do update set title = excluded.title, meal = excluded.meal, servings = excluded.servings,
  cook_minutes = excluded.cook_minutes, description = excluded.description, steps = excluded.steps, photo_path = excluded.photo_path;

delete from public.recipe_ingredients where recipe_id in (select id from public.recipes where owner_id is null);
insert into public.recipe_ingredients (recipe_id, food_id, grams, position)
select r.id, f.id, v.grams, v.position from (values
${ingredients.join(",\n")}
) as v(slug, food, grams, position)
join public.recipes r on r.slug = v.slug and r.owner_id is null
join public.foods f on f.name = v.food and f.owner_id is null;
`;
const out = path.join(dir, "..", "supabase", "seed", "recipes.sql");
fs.writeFileSync(out, sql);
console.log(`Готово: ${recipes.length} блюд, ${ingredients.length} ингредиентов -> ${path.relative(process.cwd(), out)}`);
