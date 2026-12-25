import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { MEALS, MEAL_KEYS, fmt, isMeal, type Meal } from "@/lib/meals";
import { nutritionFor, type Nutrition } from "@/lib/recipes";
import { Cover } from "./cover";
import { FoodTabs } from "./tabs";
import { Hero } from "@/components/hero";

type Row = {
  id: number; title: string; meal: Meal; cook_minutes: number | null; photo_path: string | null;
  recipe_nutrition?: Nutrition;
};

export default async function RecipesPage({ searchParams }: { searchParams: Promise<{ meal?: string }> }) {
  const sp = await searchParams;
  const meal = isMeal(sp.meal) ? sp.meal : null;

  const supabase = await createClient();
  const { profile } = await getProfile();
  let query = supabase.from("recipes")
    .select("id,title,meal,cook_minutes,photo_path").order("id");
  if (meal) query = query.eq("meal", meal);
  const { data } = await query;
  const found = (data ?? []) as Row[];
  const nutrition = await nutritionFor(supabase, found.map((r) => r.id));
  const rows = found.map((r) => ({ ...r, recipe_nutrition: nutrition.get(r.id) }))
    .filter((r) => r.recipe_nutrition && (!profile?.halal || r.recipe_nutrition.halal));

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium ${active ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface"}`;

  return (
    <div className="space-y-4">
      <Hero art="food" title="Питание" subtitle="Каталог блюд и рацион" />
      <FoodTabs active="recipes" />
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4" aria-label="Приём пищи">
        <Link href="/recipes" className={chip(!meal)}>Все</Link>
        {MEAL_KEYS.map((m) => <Link key={m} href={`/recipes?meal=${m}`} className={chip(meal === m)}>{MEALS[m]}</Link>)}
      </nav>

      <ul className="grid grid-cols-2 gap-3">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/recipes/${r.id}`} className="block overflow-hidden rounded-2xl border border-line bg-surface">
              <Cover path={r.photo_path} title={r.title} meal={r.meal} className="aspect-[4/3] w-full" />
              <div className="p-3">
                <p className="line-clamp-2 min-h-10 text-sm font-semibold leading-5">{r.title}</p>
                <p className="mt-1.5 text-sm font-semibold">{fmt(Number(r.recipe_nutrition?.kcal ?? 0))} ккал</p>
                <p className="text-xs text-muted">
                  Б {fmt(Number(r.recipe_nutrition?.protein ?? 0))} · Ж {fmt(Number(r.recipe_nutrition?.fat ?? 0))} · У {fmt(Number(r.recipe_nutrition?.carbs ?? 0))}
                  {r.cook_minutes ? ` · ${r.cook_minutes} мин` : ""}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="card text-muted">Блюд в этом разделе пока нет.</p>}
    </div>
  );
}
