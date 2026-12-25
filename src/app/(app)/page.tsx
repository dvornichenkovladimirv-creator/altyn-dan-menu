import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile, profileTargets } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { formatDay, isDay, shiftDay, today } from "@/lib/dates";
import { MEALS, MEAL_KEYS, fmt, type Meal } from "@/lib/meals";
import { deleteEntry } from "./diary-actions";

type Entry = {
  id: number; meal: Meal; title: string; grams: number | null; servings: number | null;
  kcal: number; protein: number; fat: number; carbs: number;
};

const MACROS = [
  { key: "protein", label: "Белки", color: "bg-protein" },
  { key: "fat", label: "Жиры", color: "bg-fat" },
  { key: "carbs", label: "Углеводы", color: "bg-carbs" },
] as const;

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const sp = await searchParams;
  const now = today();
  const day = isDay(sp.day) ? sp.day : now;

  const { profile } = await getProfile();
  const targets = profileTargets(profile);
  if (!profile || !targets) redirect("/profile");
  const { final } = targets;

  const supabase = await createClient();
  const { data } = await supabase.from("diary_entries")
    .select("id,meal,title,grams,servings,kcal,protein,fat,carbs").eq("day", day).order("id");
  const entries = (data ?? []) as Entry[];

  const sum = (k: "kcal" | "protein" | "fat" | "carbs", list = entries) => list.reduce((a, e) => a + Number(e[k]), 0);
  const eaten = Math.round(sum("kcal"));
  const left = final.kcal - eaten;
  const pct = Math.min(100, (eaten / final.kcal) * 100);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <Link href={`/?day=${shiftDay(day, -1)}`} aria-label="Предыдущий день" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div className="text-center">
          <h1 className="text-lg font-bold tracking-tight">{day === now ? "Сегодня" : formatDay(day)}</h1>
          {day === now ? <p className="text-sm text-muted">{formatDay(day)}</p>
            : <Link href="/" className="text-sm font-medium text-accent">Вернуться к сегодня</Link>}
        </div>
        <Link href={`/?day=${shiftDay(day, 1)}`} aria-label="Следующий день" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">›</Link>
      </header>

      <section className="card">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm text-muted">Съедено</p>
            <p className="text-4xl font-bold tracking-tight">{fmt(eaten)} <span className="text-base font-medium text-muted">из {fmt(final.kcal)} ккал</span></p>
          </div>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <div className={`h-full rounded-full ${left < 0 ? "bg-protein" : "bg-accent"}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-sm text-muted">
          {left >= 0 ? `Осталось ${fmt(left)} ккал` : `Перебор на ${fmt(-left)} ккал`}
        </p>

        <dl className="mt-4 grid grid-cols-3 gap-3">
          {MACROS.map((m) => {
            const v = sum(m.key);
            return (
              <div key={m.key}>
                <dt className="text-sm text-muted">{m.label}</dt>
                <dd className="mt-0.5 font-semibold">{fmt(v)} <span className="font-normal text-muted">/ {final[m.key]} г</span></dd>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className={`h-full rounded-full ${m.color}`} style={{ width: `${Math.min(100, (v / final[m.key]) * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </dl>
      </section>

      {MEAL_KEYS.map((meal) => {
        const list = entries.filter((e) => e.meal === meal);
        return (
          <section key={meal} className="card">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">{MEALS[meal]}</h2>
              {list.length > 0 && <p className="text-sm text-muted">{fmt(sum("kcal", list))} ккал</p>}
            </div>
            {list.length > 0 && (
              <ul className="mt-2 divide-y divide-line">
                {list.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{e.title}</p>
                      <p className="text-sm text-muted">
                        {e.grams != null ? `${fmt(Number(e.grams))} г` : `${fmt(Number(e.servings), 2)} порц.`} · Б {fmt(Number(e.protein))} · Ж {fmt(Number(e.fat))} · У {fmt(Number(e.carbs))}
                      </p>
                    </div>
                    <p className="font-semibold tabular-nums">{fmt(Number(e.kcal))}</p>
                    <form action={deleteEntry}>
                      <input type="hidden" name="id" value={e.id} />
                      <button aria-label={`Удалить: ${e.title}`} className="grid size-9 place-items-center rounded-full text-xl text-muted">×</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/add?meal=${meal}&day=${day}`} className="mt-2 inline-block py-1 font-semibold text-accent">+ Добавить</Link>
          </section>
        );
      })}
    </div>
  );
}
