import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile, profileTargets } from "@/lib/profile";
import { nutritionFor } from "@/lib/recipes";
import { formatDay, shiftDay, today } from "@/lib/dates";
import { MEALS, MEAL_KEYS, fmt, type Meal } from "@/lib/meals";
import { FoodTabs } from "../recipes/tabs";
import { createPlan, deletePlan, logDay, replaceItem } from "./actions";
import { STYLES, type PlanStyle } from "@/lib/plan";
import { Hero } from "@/components/hero";

type Item = { id: number; day: string; meal: Meal; recipe_id: number; servings: number; logged: boolean; leftover: boolean; recipes: { title: string } | null };

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { profile } = await getProfile();
  const targets = profileTargets(profile);
  if (!profile || !targets) redirect("/profile");

  const now = today();
  const { data: plan } = await supabase.from("meal_plans").select("id,start_day,days,kcal_target,style,batch")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  const end = plan ? shiftDay(plan.start_day, plan.days - 1) : null;
  const active = plan && end! >= now ? plan : null;

  const create = (
    <form action={createPlan} className="space-y-3">
      <div>
        <label className="label" htmlFor="style">Стиль питания</label>
        <select id="style" name="style" defaultValue="balanced" className="field">
          {(Object.keys(STYLES) as PlanStyle[]).map((k) => <option key={k} value={k}>{STYLES[k].label} — {STYLES[k].hint.toLowerCase()}</option>)}
        </select>
      </div>
      <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3">
        <span>
          <span className="block font-medium">Готовить на два дня</span>
          <span className="block text-sm text-muted">Обед и ужин повторяются на следующий день: меньше готовки и короче список покупок</span>
        </span>
        <input type="checkbox" name="batch" defaultChecked className="size-5 accent-(--accent)" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button name="days" value="7" className="btn">На неделю</button>
        <button name="days" value="30" className="btn !bg-surface !text-accent border border-line">На месяц</button>
      </div>
    </form>
  );

  if (!active) {
    return (
      <div className="space-y-4">
        <Hero art="food" title="Питание" subtitle="Каталог блюд и рацион" />
        <FoodTabs active="plan" />
        <section className="card space-y-3">
          <h2 className="font-semibold">{plan ? "Рацион закончился" : "Рациона пока нет"}</h2>
          <p className="text-sm text-muted">
            Составим меню под вашу норму — {fmt(targets.final.kcal)} ккал и {targets.final.protein} г белка в день.
            Блюда берутся из каталога{profile.halal ? ", только халяль" : ""}, любое можно заменить.
          </p>
          {create}
        </section>
      </div>
    );
  }

  const showAll = sp.all === "1";
  const from = now > active.start_day ? now : active.start_day;
  const to = showAll ? end! : shiftDay(from, 6) < end! ? shiftDay(from, 6) : end!;
  const { data } = await supabase.from("meal_plan_items").select("id,day,meal,recipe_id,servings,logged,leftover,recipes(title)")
    .eq("plan_id", active.id).gte("day", from).lte("day", to).order("day");
  const items = (data ?? []) as unknown as Item[];
  const nutrition = await nutritionFor(supabase, [...new Set(items.map((i) => i.recipe_id))]);
  const days = [...new Set(items.map((i) => i.day))];

  return (
    <div className="space-y-4">
      <Hero art="food" title="Питание" subtitle="Каталог блюд и рацион" />
      <FoodTabs active="plan" />

      <section className="card">
        <p className="text-sm text-muted">Рацион на {active.days === 7 ? "неделю" : "месяц"} · до {formatDay(end!).toLowerCase()}</p>
        <p className="font-semibold">Норма {fmt(active.kcal_target)} ккал в день</p>
        <p className="text-sm text-muted">{STYLES[active.style as PlanStyle]?.label ?? "Сбалансированный"}{active.batch ? " · готовим на два дня" : ""}</p>
        {active.kcal_target !== targets.final.kcal && (
          <p className="mt-2 rounded-xl bg-accent-soft p-3 text-sm">Ваша норма изменилась на {fmt(targets.final.kcal)} ккал. Составьте рацион заново, чтобы он ей соответствовал.</p>
        )}
        <Link href="/plan/shopping" className="btn mt-3">Список покупок</Link>
      </section>

      {days.map((day) => {
        const list = MEAL_KEYS.flatMap((m) => items.filter((i) => i.day === day && i.meal === m));
        const sum = (k: "kcal" | "protein") => list.reduce((a, i) => a + (nutrition.get(i.recipe_id)?.[k] ?? 0) * Number(i.servings), 0);
        const pending = list.some((i) => !i.logged);
        return (
          <section key={day} className="card">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-semibold">{day === now ? "Сегодня" : formatDay(day)}</h2>
              <p className="shrink-0 text-sm text-muted">{fmt(sum("kcal"))} ккал · Б {fmt(sum("protein"))}</p>
            </div>
            <ul className="mt-1 divide-y divide-line">
              {list.map((i) => (
                <li key={i.id} className="flex items-center gap-2 py-2.5">
                  <Link href={`/recipes/${i.recipe_id}?day=${day}&meal=${i.meal}`} className="min-w-0 flex-1">
                    <p className="text-xs text-muted">{MEALS[i.meal]}{i.leftover ? " · со вчера" : ""}{i.logged ? " · в дневнике" : ""}</p>
                    <p className="truncate font-medium">{i.recipes?.title}</p>
                    <p className="text-sm text-muted">
                      {Number(i.servings) === 1 ? "1 порция" : `${fmt(Number(i.servings), 1)} порции`} · {fmt((nutrition.get(i.recipe_id)?.kcal ?? 0) * Number(i.servings))} ккал
                    </p>
                  </Link>
                  {!i.logged && (
                    <form action={replaceItem}>
                      <input type="hidden" name="id" value={i.id} />
                      <button aria-label={`Заменить: ${i.recipes?.title}`} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-accent">Заменить</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            {pending && day <= now && (
              <form action={logDay} className="mt-2">
                <input type="hidden" name="plan_id" value={active.id} /><input type="hidden" name="day" value={day} />
                <button className="py-1 font-semibold text-accent">Записать день в дневник</button>
              </form>
            )}
          </section>
        );
      })}

      {!showAll && to < end! && <Link href="/plan?all=1" className="btn !bg-surface !text-accent border border-line">Показать все дни</Link>}

      <details className="card">
        <summary className="cursor-pointer font-semibold">Составить заново или удалить</summary>
        <p className="mt-2 text-sm text-muted">Новый рацион заменит текущий. Записи в дневнике останутся.</p>
        <div className="mt-3">{create}</div>
        <form action={deletePlan} className="mt-2">
          <input type="hidden" name="id" value={active.id} />
          <button className="w-full py-2 text-sm font-semibold text-protein">Удалить рацион</button>
        </form>
      </details>
    </div>
  );
}
