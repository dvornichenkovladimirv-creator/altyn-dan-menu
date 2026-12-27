import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isDay } from "@/lib/dates";
import { isMeal, type Meal } from "@/lib/meals";
import { mergeRows, per100, type DishRow } from "@/lib/my-dish";
import { DishEditor } from "./editor";

const FOOD = "id,name,kcal,protein,fat,carbs";
type Food = { id: number; name: string; kcal: number; protein: number; fat: number; carbs: number };
type Ingredient = { grams: number; position: number; foods: Food | null };
const row = (f: Food, grams: number): DishRow => ({ food_id: f.id, name: f.name, grams: Math.round(grams * 10) / 10, kcal: Number(f.kcal), protein: Number(f.protein), fat: Number(f.fat), carbs: Number(f.carbs) });

// Новое блюдо с нуля, из приёма пищи дневника (?day=&meal=) или правка своего (?id=).
export default async function DishPage({ searchParams }: { searchParams: Promise<{ id?: string; day?: string; meal?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  let rows: DishRow[] = [], title = "", servings = 1, id: number | null = null, skipped = 0;
  let meal: Meal = isMeal(sp.meal) ? sp.meal : "lunch";
  let back = "/recipes";

  if (sp.id) {
    const { data } = await supabase.from("recipes").select(`id,title,meal,servings,recipe_ingredients(grams,position,foods(${FOOD}))`)
      .eq("id", Number(sp.id) || 0).not("owner_id", "is", null).maybeSingle();
    if (!data) notFound();
    id = data.id; title = data.title; meal = data.meal as Meal; servings = data.servings; back = `/recipes/${id}`;
    rows = (data.recipe_ingredients as unknown as Ingredient[]).sort((a, b) => a.position - b.position).flatMap((i) => (i.foods ? [row(i.foods, Number(i.grams))] : []));
  } else if (isDay(sp.day) && isMeal(sp.meal)) {
    back = `/?day=${sp.day}`;
    const { data } = await supabase.from("diary_entries")
      .select(`title,grams,servings,kcal,protein,fat,carbs,fiber,sugar,salt,foods(${FOOD}),recipes(servings,recipe_ingredients(grams,position,foods(${FOOD})))`)
      .eq("day", sp.day).eq("meal", sp.meal).order("id");
    type Entry = { title: string; grams: number | null; servings: number | null; kcal: number; protein: number; fat: number; carbs: number; fiber: number | null; sugar: number | null; salt: number | null; foods: Food | null; recipes: { servings: number; recipe_ingredients: Ingredient[] } | null };
    for (const e of (data ?? []) as unknown as Entry[]) {
      const grams = Number(e.grams ?? 0);
      if (e.foods && grams > 0) rows.push(row(e.foods, grams));
      // Блюдо внутри приёма пищи раскладываем на его продукты.
      else if (e.recipes) rows.push(...e.recipes.recipe_ingredients.flatMap((i) => (i.foods ? [row(i.foods, (Number(i.grams) * Number(e.servings ?? 1)) / e.recipes!.servings)] : [])));
      else {
        const own = per100({ title: e.title, grams, kcal: Number(e.kcal), protein: Number(e.protein), fat: Number(e.fat), carbs: Number(e.carbs), fiber: e.fiber, sugar: e.sugar, salt: e.salt });
        if (own) rows.push(own); else skipped++;
      }
    }
    rows = mergeRows(rows);
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <Link href={back} aria-label="Назад" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <h1 className="text-xl font-bold tracking-tight">{id ? "Изменить блюдо" : "Моё блюдо"}</h1>
      </header>
      {skipped > 0 && <p className="card text-sm">Не перенеслось записей без веса: {skipped}. Добавьте их поиском.</p>}
      <DishEditor id={id} title={title} meal={meal} servings={servings} rows={rows} />
    </div>
  );
}
