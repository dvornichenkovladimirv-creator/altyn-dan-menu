import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { isDay, today } from "@/lib/dates";
import { MEALS, fmt, isMeal } from "@/lib/meals";
import { nutritionFor, type Nutrition } from "@/lib/recipes";
import { SearchBox } from "./search-box";
import { WorldSearch } from "./world-search";
import { frequent } from "@/lib/diary";
import { quickAddDish, quickAddFood } from "../diary-actions";
import { shiftDay } from "@/lib/dates";

type Food = { id: number; name: string; kcal: number; protein: number; fat: number; carbs: number; owner_id: string | null };
type Recipe = { id: number; title: string; recipe_nutrition?: Nutrition };

export default async function AddPage({ searchParams }: { searchParams: Promise<{ q?: string; meal?: string; day?: string }> }) {
  const sp = await searchParams;
  const day = isDay(sp.day) ? sp.day : today();
  const meal = isMeal(sp.meal) ? sp.meal : "snack";
  const q = (sp.q ?? "").trim().slice(0, 60);
  const ctx = `day=${day}&meal=${meal}`;

  const supabase = await createClient();
  const { profile } = await getProfile();
  const halalOnly = profile?.halal ?? false;

  let foods: Food[] = [];
  let recipes: Recipe[] = [];
  let recent = false;
  let often: { food: Food; grams: number; times: number }[] = [];

  let mine: Recipe[] = [];

  if (q) {
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    let fq = supabase.from("foods").select("id,name,kcal,protein,fat,carbs,owner_id").ilike("name", like).order("name").limit(40);
    if (halalOnly) fq = fq.eq("halal", true);
    const [f, r] = await Promise.all([
      fq,
      supabase.from("recipes").select("id,title").ilike("title", like).order("title").limit(10),
    ]);
    foods = (f.data ?? []) as Food[];
    const found = (r.data ?? []) as Recipe[];
    const nutrition = await nutritionFor(supabase, found.map((x) => x.id));
    recipes = found.map((x) => ({ ...x, recipe_nutrition: nutrition.get(x.id) }))
      .filter((x) => x.recipe_nutrition && (!halalOnly || x.recipe_nutrition.halal));
  } else {
    // Без запроса показываем то, что добавляли недавно.
    const { data } = await supabase.from("diary_entries").select("food_id").not("food_id", "is", null).order("id", { ascending: false }).limit(60);
    const ids = [...new Set((data ?? []).map((d) => d.food_id as number))].slice(0, 12);
    if (ids.length) {
      const f = await supabase.from("foods").select("id,name,kcal,protein,fat,carbs,owner_id").in("id", ids);
      foods = ((f.data ?? []) as Food[]).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      recent = true;
    }
    // Свои блюда: сначала для этого приёма пищи, затем новые.
    const own = await supabase.from("recipes").select("id,title,meal").not("owner_id", "is", null).order("id", { ascending: false }).limit(50);
    const sorted = [...(own.data ?? [])].sort((a, b) => Number(b.meal === meal) - Number(a.meal === meal)).slice(0, 6);
    const n = await nutritionFor(supabase, sorted.map((r) => r.id as number));
    mine = sorted.map((r) => ({ id: r.id as number, title: r.title as string, recipe_nutrition: n.get(r.id as number) })).filter((r) => r.recipe_nutrition);
    // Что записывали чаще всего за три месяца — с обычной порцией, чтобы добавить в одно касание.
    const eaten = await supabase.from("diary_entries").select("food_id,grams,base_amount").not("food_id", "is", null).gte("day", shiftDay(today(), -90)).limit(1500);
    const top = frequent((eaten.data ?? []) as { food_id: number; grams: number | null; base_amount: number | null }[]);
    if (top.length) {
      let fq = supabase.from("foods").select("id,name,kcal,protein,fat,carbs,owner_id").in("id", top.map((t) => t.food_id));
      if (halalOnly) fq = fq.eq("halal", true);
      const byId = new Map((((await fq).data ?? []) as Food[]).map((f) => [f.id, f]));
      often = top.flatMap((t) => (byId.has(t.food_id) ? [{ food: byId.get(t.food_id)!, grams: t.grams, times: t.times }] : []));
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <Link href={`/?day=${day}`} aria-label="Назад" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <h1 className="text-xl font-bold tracking-tight">{MEALS[meal]}: добавить</h1>
      </header>

      <Suspense><SearchBox initial={q} /></Suspense>

      {mine.length > 0 && (
        <section>
          <h2 className="label">Мои блюда</h2>
          <ul className="card divide-y divide-line !py-1">
            {mine.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <Link href={`/recipes/${r.id}?${ctx}`} className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.title}</span>
                  <span className="block text-sm text-muted">{fmt(r.recipe_nutrition!.kcal)} ккал · Б {fmt(r.recipe_nutrition!.protein)}</span>
                </Link>
                <form action={quickAddDish}>
                  <input type="hidden" name="recipe_id" value={r.id} />
                  <input type="hidden" name="day" value={day} /><input type="hidden" name="meal" value={meal} />
                  <button aria-label={`Добавить порцию: ${r.title}`} className="h-10 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent">+ порция</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {often.length > 0 && (
        <section>
          <h2 className="label">Часто едите</h2>
          <ul className="card divide-y divide-line !py-1">
            {often.map(({ food, grams }) => (
              <li key={food.id} className="flex items-center gap-3 py-2.5">
                <Link href={`/add/food/${food.id}?${ctx}`} className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{food.name}</span>
                  <span className="block text-sm text-muted">{fmt(grams)} г · {fmt((Number(food.kcal) * grams) / 100)} ккал</span>
                </Link>
                <form action={quickAddFood}>
                  <input type="hidden" name="food_id" value={food.id} /><input type="hidden" name="grams" value={grams} />
                  <input type="hidden" name="day" value={day} /><input type="hidden" name="meal" value={meal} />
                  <button aria-label={`Добавить: ${food.name}, ${grams} г`} className="h-10 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent">+ {fmt(grams)} г</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {recipes.length > 0 && (
        <section>
          <h2 className="label">Блюда</h2>
          <ul className="card divide-y divide-line !py-1">
            {recipes.map((r) => (
              <li key={r.id}>
                <Link href={`/recipes/${r.id}?${ctx}`} className="flex items-center justify-between gap-3 py-3">
                  <span className="font-medium">{r.title}</span>
                  <span className="shrink-0 text-sm text-muted">{fmt(Number(r.recipe_nutrition?.kcal ?? 0))} ккал/порц.</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {foods.length > 0 && (
        <section>
          <h2 className="label">{recent ? "Недавние" : "Продукты"}</h2>
          <ul className="card divide-y divide-line !py-1">
            {foods.map((f) => (
              <li key={f.id}>
                <Link href={`/add/food/${f.id}?${ctx}`} className="block py-3">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{f.name}</span>
                    <span className="shrink-0 text-sm text-muted">{fmt(Number(f.kcal))} ккал</span>
                  </span>
                  <span className="text-sm text-muted">
                    на 100 г · Б {fmt(Number(f.protein), 1)} · Ж {fmt(Number(f.fat), 1)} · У {fmt(Number(f.carbs), 1)}{f.owner_id ? " · мой продукт" : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {q && foods.length === 0 && recipes.length === 0 && (
        <p className="card text-muted">В основной базе «{q}» нет. Поищите среди магазинных товаров или добавьте продукт сами — по данным с упаковки.</p>
      )}
      {q.length >= 2 && <WorldSearch key={q} q={q} day={day} meal={meal} />}
      {!q && !recent && (
        <p className="card text-muted">Начните вводить название: «гречка», «куриная грудка», «плов».</p>
      )}

      <Link href={`/add/text?${ctx}`} className="btn">Описать словами или голосом</Link>
      <div className="grid grid-cols-3 gap-2">
        <Link href={`/add/photo?${ctx}`} className="btn !bg-surface !text-accent border border-line">Фото</Link>
        <Link href={`/add/barcode?${ctx}`} className="btn !bg-surface !text-accent border border-line">Штрихкод</Link>
        <Link href={`/add/new?${ctx}${q ? `&name=${encodeURIComponent(q)}` : ""}`} className="btn !bg-surface !text-accent border border-line">Свой</Link>
      </div>
    </div>
  );
}
