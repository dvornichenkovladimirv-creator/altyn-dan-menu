import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile, profileTargets } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { formatDay, isDay, shiftDay, today } from "@/lib/dates";
import { MEALS, MEAL_KEYS, fmt, type Meal } from "@/lib/meals";
import { daysWord, streak, waterGoal, type HabitKind } from "@/lib/habits";
import { deleteEntry } from "./diary-actions";
import { addWater, toggleHabit } from "./today-actions";

type Entry = {
  id: number; meal: Meal; title: string; grams: number | null; servings: number | null;
  kcal: number; protein: number; fat: number; carbs: number;
};
type Habit = { id: number; title: string; kind: HabitKind; start_day: string; habit_marks: { day: string }[] };

const MACROS = [
  { key: "protein", label: "Белки", color: "bg-protein" },
  { key: "fat", label: "Жиры", color: "bg-fat" },
  { key: "carbs", label: "Углеводы", color: "bg-carbs" },
] as const;

const RING = 2 * Math.PI * 52;

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const sp = await searchParams;
  const now = today();
  const day = isDay(sp.day) ? sp.day : now;
  const isToday = day === now;

  const { profile } = await getProfile();
  const targets = profileTargets(profile);
  if (!profile || !targets) redirect("/profile");
  const { final } = targets;

  const supabase = await createClient();
  const [entriesRes, waterRes, habitsRes] = await Promise.all([
    supabase.from("diary_entries").select("id,meal,title,grams,servings,kcal,protein,fat,carbs").eq("day", day).order("id"),
    supabase.from("water_days").select("ml").eq("day", day).maybeSingle(),
    isToday ? supabase.from("habits").select("id,title,kind,start_day,habit_marks(day)").eq("archived", false).order("id") : Promise.resolve({ data: [] }),
  ]);
  const entries = (entriesRes.data ?? []) as Entry[];
  const habits = (habitsRes.data ?? []) as unknown as Habit[];

  const sum = (k: "kcal" | "protein" | "fat" | "carbs", list = entries) => list.reduce((a, e) => a + Number(e[k]), 0);
  const eaten = Math.round(sum("kcal"));
  const left = final.kcal - eaten;
  const share = Math.min(1, eaten / final.kcal);

  const water = waterRes.data?.ml ?? 0;
  const goal = waterGoal(profile.weight_kg != null ? Number(profile.weight_kg) : null);
  const glasses = goal / 250;
  const full = Math.min(glasses, Math.floor(water / 250));

  return (
    <div className="space-y-4">
      <header className="rise flex items-center justify-between gap-2">
        <Link href={`/?day=${shiftDay(day, -1)}`} aria-label="Предыдущий день" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div className="text-center">
          <h1 className="text-lg font-bold tracking-tight">{isToday ? (profile.name ? `Привет, ${profile.name}` : "Сегодня") : formatDay(day)}</h1>
          {isToday ? <p className="text-sm text-muted">{formatDay(day)}</p>
            : <Link href="/" className="text-sm font-medium text-accent">Вернуться к сегодня</Link>}
        </div>
        <Link href={`/?day=${shiftDay(day, 1)}`} aria-label="Следующий день" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">›</Link>
      </header>

      <section className="card">
        <div className="flex items-center gap-4">
          <div className="relative size-32 shrink-0" role="progressbar" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Калории за день">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90">
              <circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" strokeWidth="11" />
              <circle cx="60" cy="60" r="52" fill="none" stroke={left < 0 ? "var(--protein)" : "var(--accent)"} strokeWidth="11" strokeLinecap="round"
                strokeDasharray={RING} strokeDashoffset={RING * (1 - share)} className="ring neon-glow" style={{ "--ring-len": RING } as React.CSSProperties} />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="neon-text text-2xl font-bold leading-none tracking-tight">{fmt(Math.abs(left))}</p>
                <p className="mt-1 text-[11px] leading-tight text-muted">{left >= 0 ? "ккал осталось" : "ккал перебор"}</p>
              </div>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">Съедено</p>
            <p className="text-2xl font-bold tracking-tight">{fmt(eaten)} <span className="text-sm font-medium text-muted">из {fmt(final.kcal)} ккал</span></p>
            <dl className="mt-2 space-y-1.5">
              {MACROS.map((m) => {
                const v = sum(m.key);
                return (
                  <div key={m.key}>
                    <div className="flex justify-between text-xs"><dt className="text-muted">{m.label}</dt><dd><b>{fmt(v)}</b><span className="text-muted"> / {final[m.key]} г</span></dd></div>
                    <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-line">
                      <div className={`bar h-full rounded-full ${m.color}`} style={{ width: `${Math.min(100, (v / final[m.key]) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
      </section>

      <section className="card rise-2">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/water.webp" alt="" width={56} height={56} className="art size-14 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">Вода</h2>
            <p className="text-sm text-muted"><b className="text-foreground">{fmt(water / 1000, 2)} л</b> из {fmt(goal / 1000, 2)} л{water >= goal ? " · цель достигнута" : ""}</p>
          </div>
        </div>
        <ol className="mt-3 flex flex-wrap gap-1.5" aria-label={`Выпито стаканов: ${full} из ${glasses}`}>
          {Array.from({ length: glasses }, (_, i) => (
            <li key={i} className={`h-7 w-5 rounded-b-lg rounded-t-sm border-2 ${i < full ? "border-carbs bg-carbs/70" : "border-line"} ${i === full - 1 ? "pop" : ""}`} />
          ))}
        </ol>
        {isToday && (
          <form action={addWater} className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
            <button name="ml" value="250" className="btn !bg-carbs !shadow-none">+ стакан</button>
            <button name="ml" value="500" className="btn !bg-surface !text-carbs border border-line">+ 0,5 л</button>
            <button name="ml" value="-250" aria-label="Убрать стакан" disabled={water === 0} className="rounded-xl border border-line bg-surface px-4 text-lg text-muted disabled:opacity-40">−</button>
          </form>
        )}
        <p className="mt-2 text-xs text-muted">Ориентир — 30 мл на кг веса. Это общее правило, а не медицинская норма.</p>
      </section>

      {isToday && (
        <section className="card rise-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/habits.webp" alt="" width={56} height={56} className="art size-14 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Привычки</h2>
              <p className="text-sm text-muted">{habits.length ? "Отметьте сегодняшний день" : "Выработать полезное или бросить вредное"}</p>
            </div>
            <Link href="/habits" className="shrink-0 py-1 text-sm font-semibold text-accent">{habits.length ? "Все" : "Добавить"}</Link>
          </div>
          {habits.length > 0 && (
            <ul className="mt-2 divide-y divide-line">
              {habits.map((h) => {
                const marks = h.habit_marks.map((m) => m.day);
                const marked = marks.includes(now);
                const n = streak(h.kind, marks, now, h.start_day);
                return (
                  <li key={h.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{h.title}</p>
                      <p className="text-xs text-muted">{n} {daysWord(n)} {h.kind === "build" ? "подряд" : "без срыва"}</p>
                    </div>
                    <form action={toggleHabit}>
                      <input type="hidden" name="id" value={h.id} />
                      <button aria-pressed={marked} aria-label={h.kind === "build" ? `Отметить: ${h.title}` : `Срыв: ${h.title}`}
                        className={`grid size-10 place-items-center rounded-full border-2 text-lg font-bold ${marked ? (h.kind === "build" ? "pop border-accent bg-accent text-on-accent" : "pop border-protein bg-protein text-white") : "border-line text-muted"}`}>
                        {h.kind === "build" ? "✓" : "✕"}
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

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
