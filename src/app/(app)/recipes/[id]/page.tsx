import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isDay, today } from "@/lib/dates";
import { MEALS, fmt, isMeal, type Meal } from "@/lib/meals";
import { ExtrasRow } from "@/components/extras";
import { nutritionFor } from "@/lib/recipes";
import { Cover } from "../cover";
import { RecipeForm } from "./form";
import { deleteDish } from "../dish-actions";

type Recipe = {
  id: number; title: string; description: string | null; meal: Meal; servings: number;
  cook_minutes: number | null; steps: string[]; photo_path: string | null; owner_id: string | null;
  recipe_ingredients: { grams: number; position: number; foods: { name: string } | null }[];
};

export default async function RecipePage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ meal?: string; day?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const { data } = await supabase.from("recipes")
    .select("id,title,description,meal,servings,cook_minutes,steps,photo_path,owner_id,recipe_ingredients(grams,position,foods(name))")
    .eq("id", Number(id) || 0).maybeSingle();
  if (!data) notFound();
  const r = data as unknown as Recipe;
  const n = (await nutritionFor(supabase, [r.id])).get(r.id);
  const day = isDay(sp.day) ? sp.day : today();
  const meal = isMeal(sp.meal) ? sp.meal : r.meal;
  const ingredients = [...r.recipe_ingredients].sort((a, b) => a.position - b.position);

  return (
    <div className="space-y-4">
      <div className="relative -mx-4 -mt-6">
        <Cover path={r.photo_path} title={r.title} meal={r.meal} className="aspect-[4/3] w-full" />
        <Link href={sp.day ? `/add?day=${day}&meal=${meal}` : "/recipes"} aria-label="Назад"
          className="absolute left-4 top-4 grid size-10 place-items-center rounded-full bg-surface/90 text-lg">‹</Link>
      </div>

      <header>
        <p className="text-sm text-muted">
          {MEALS[r.meal]}{r.cook_minutes ? ` · ${r.cook_minutes} мин` : ""} · {r.servings} порц.{n?.halal ? " · халяль" : ""}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{r.title}</h1>
        {r.description && <p className="mt-1 text-muted">{r.description}</p>}
      </header>

      {n && (
        <dl className="card grid grid-cols-4 gap-2 text-center">
          {([["Ккал", n.kcal], ["Белки", n.protein], ["Жиры", n.fat], ["Углеводы", n.carbs]] as const).map(([label, v]) => (
            <div key={label}>
              <dd className="text-lg font-semibold">{fmt(Number(v))}</dd>
              <dt className="text-xs text-muted">{label}</dt>
            </div>
          ))}
          <ExtrasRow value={n} className="col-span-4" />
          <p className="col-span-4 text-xs text-muted">на одну порцию, рассчитано по сырым ингредиентам; соль — без той, что добавите при готовке</p>
        </dl>
      )}

      <RecipeForm recipeId={r.id} day={day} meal={meal} />

      <section className="card">
        <h2 className="font-semibold">Ингредиенты <span className="font-normal text-muted">на {r.servings} порц.</span></h2>
        <ul className="mt-2 divide-y divide-line">
          {ingredients.map((i) => (
            <li key={i.position} className="flex justify-between gap-3 py-2">
              <span>{i.foods?.name}</span>
              <span className="shrink-0 text-muted">{fmt(Number(i.grams))} г</span>
            </li>
          ))}
        </ul>
      </section>

      {r.steps.length > 0 && <section className="card">
        <h2 className="font-semibold">Приготовление</h2>
        <ol className="mt-2 space-y-3">
          {r.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </section>}

      {r.owner_id && (
        <div className="space-y-2">
          <Link href={`/recipes/edit?id=${r.id}`} className="btn !bg-surface !text-accent border border-line !shadow-none">Изменить блюдо</Link>
          <details>
            <summary className="cursor-pointer py-2 text-center text-sm font-semibold text-muted">Удалить блюдо</summary>
            <form action={deleteDish} className="mt-1">
              <input type="hidden" name="id" value={r.id} />
              <button className="w-full py-2 text-sm font-semibold text-protein">Да, удалить. Записи в дневнике останутся</button>
            </form>
          </details>
        </div>
      )}
    </div>
  );
}
