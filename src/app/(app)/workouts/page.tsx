import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDay, shiftDay, today } from "@/lib/dates";
import { volume, type SetRow } from "@/lib/training";
import { createWorkout, repeatWorkout } from "./actions";
import { DAILY_SLUG, PROGRAMS, STREAK_TITLES, SWAP_SLUG, dailyStreak, findProgram, isSwapDay } from "@/lib/programs";
import { DailyAction } from "@/components/daily-action";
import { daysWord } from "@/lib/habits";
import { Hero } from "@/components/hero";
import { AvatarCard } from "@/components/avatar-card";

type Row = { id: number; day: string; title: string; workout_exercises: { exercises: { name: string } | null; workout_sets: SetRow[] }[] };

export default async function WorkoutsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("workouts")
    .select("id,day,title,workout_exercises(exercises(name),workout_sets(reps,weight_kg,minutes,distance_km))")
    .order("day", { ascending: false }).order("id", { ascending: false }).limit(60);
  const rows = (data ?? []) as unknown as Row[];
  const now = today();
  // Сделанной считаем тренировку хотя бы с одним подходом.
  const done = rows.filter((r) => r.workout_exercises.some((e) => e.workout_sets.length));
  const weekAgo = shiftDay(now, -6), monthAgo = shiftDay(now, -29);
  const week = done.filter((r) => r.day >= weekAgo).length, month = done.filter((r) => r.day >= monthAgo).length;

  // Ежедневная тренировка: отдельный блок с серией и кнопкой запуска в одно касание.
  const swap = isSwapDay(now), daily = findProgram(swap ? SWAP_SLUG : DAILY_SLUG);
  const dailyDay = daily?.days[0];
  const dailyRows = done.filter((r) => STREAK_TITLES.includes(r.title));
  const doneToday = dailyRows.find((r) => r.day === now);
  const streak = dailyStreak(dailyRows.map((r) => r.day), now, shiftDay);

  return (
    <div className="space-y-4">
      <Hero art="sport" title="Тренировки" subtitle="Журнал подходов и прогресс" />
      <AvatarCard focus="sport" />

      {daily && dailyDay && (
        <section className="card daily">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-semibold text-accent">{swap ? "Сегодня вместо ежедневной" : "Моя ежедневная"}</h2>
            <p className="text-sm font-semibold">{streak > 0 ? `${streak} ${daysWord(streak)} подряд` : "серия не начата"}</p>
          </div>
          <p className="display mt-1 text-lg">{daily.title}</p>
          <ol className="mt-2 space-y-1 text-sm">
            {dailyDay.items.map((i, n) => (
              <li key={i.exercise} className="flex items-baseline justify-between gap-3">
                <span><span className="text-muted">{n + 1}.</span> {i.exercise}</span>
                <span className="shrink-0 text-muted">{i.plan}</span>
              </li>
            ))}
          </ol>
          <div className="mt-3"><DailyAction done={doneToday} swap={swap} className="btn" /></div>
          {swap && !doneToday && <Link href="/workouts/daily" className="mt-2 block text-center text-sm font-semibold text-accent">Сделать обычную ежедневную</Link>}
        </section>
      )}

      <section className="card">
        <dl className="grid grid-cols-2 gap-2">
          <div><dt className="text-sm text-muted">За 7 дней</dt><dd className="text-2xl font-bold">{week}</dd></div>
          <div><dt className="text-sm text-muted">За 30 дней</dt><dd className="text-2xl font-bold">{month}</dd></div>
        </dl>
        <form action={createWorkout} className="mt-3"><button className="btn">Новая тренировка</button></form>
      </section>

      <section className="card">
        <h2 className="font-semibold">Готовые программы</h2>
        <p className="text-sm text-muted">По известным методикам. Выберите — упражнения и план подставятся сами.</p>
        <ul className="mt-2 divide-y divide-line">
          {PROGRAMS.map((p) => (
            <li key={p.slug}>
              <Link href={`/workouts/programs/${p.slug}`} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0"><span className="block font-medium">{p.title}</span><span className="block text-xs text-muted">{p.level} · {p.schedule}</span></span>
                <span aria-hidden className="text-lg text-muted">›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {rows.length === 0 && (
        <div className="card flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mood/neutral.webp" alt="" width={64} height={64} className="size-16 shrink-0 rounded-full object-cover ring-1 ring-accent/50" />
          <p className="text-muted">Тренировок пока нет. Начните новую — упражнения выбираются из справочника, подходы записываются в два касания.</p>
        </div>
      )}

      <ul className="space-y-3">
        {rows.map((r) => {
          const sets = r.workout_exercises.flatMap((e) => e.workout_sets);
          const vol = volume(sets);
          const minutes = Math.round(sets.reduce((a, s) => a + Number(s.minutes ?? 0), 0));
          const names = r.workout_exercises.map((e) => e.exercises?.name).filter(Boolean);
          return (
            <li key={r.id} className="card">
              <Link href={`/workouts/${r.id}`} className="block">
                <p className="text-sm text-muted">{r.day === now ? "Сегодня" : formatDay(r.day)}</p>
                <p className="font-semibold">{r.title}</p>
                <p className="text-sm text-muted">
                  {names.length ? names.slice(0, 3).join(", ") + (names.length > 3 ? ` и ещё ${names.length - 3}` : "") : "Упражнения не добавлены"}
                </p>
                {(vol > 0 || minutes > 0) && (
                  <p className="mt-1 text-sm">
                    {[sets.length ? `${sets.length} подх.` : "", vol > 0 ? `тоннаж ${vol.toLocaleString("ru-RU")} кг` : "", minutes > 0 ? `${minutes} мин` : ""].filter(Boolean).join(" · ")}
                  </p>
                )}
              </Link>
              {names.length > 0 && r.day !== now && (
                <form action={repeatWorkout} className="mt-2">
                  <input type="hidden" name="id" value={r.id} />
                  <button className="py-1 font-semibold text-accent">Повторить сегодня</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
