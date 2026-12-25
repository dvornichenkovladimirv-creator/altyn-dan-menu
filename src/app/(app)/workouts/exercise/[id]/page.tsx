import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/dates";
import { best1rm, formatSet, volume, type SetRow } from "@/lib/training";
import { WeightChart } from "../../../body/weight-chart";
import { ExerciseGuide } from "../../guide";

type Row = { workouts: { id: number; day: string }; workout_sets: (SetRow & { position: number })[] };
const n = (v: number, d = 1) => v.toLocaleString("ru-RU", { maximumFractionDigits: d });

export default async function ExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: ex } = await supabase.from("exercises").select("id,name,muscle,kind").eq("id", Number(id) || 0).maybeSingle();
  if (!ex) notFound();
  const { data } = await supabase.from("workout_exercises")
    .select("workouts!inner(id,day),workout_sets(position,reps,weight_kg,minutes,distance_km)").eq("exercise_id", ex.id).limit(300);
  const rows = ((data ?? []) as unknown as Row[]).filter((r) => r.workout_sets.length)
    .sort((a, b) => a.workouts.day.localeCompare(b.workouts.day) || a.workouts.id - b.workouts.id);

  const cardio = ex.kind === "cardio";
  // Сила: оценка разового максимума по лучшему подходу дня. Кардио: минуты за день.
  const byDay = new Map<string, number>();
  for (const r of rows) {
    const v = cardio ? r.workout_sets.reduce((a, s) => a + Number(s.minutes ?? 0), 0) : best1rm(r.workout_sets);
    if (v != null && v > 0) byDay.set(r.workouts.day, cardio ? (byDay.get(r.workouts.day) ?? 0) + v : Math.max(byDay.get(r.workouts.day) ?? 0, v));
  }
  const points = [...byDay].map(([day, v]) => ({ day, kg: Math.round(v * 10) / 10, trend: Math.round(v * 10) / 10 }));
  const record = points.length ? Math.max(...points.map((p) => p.kg)) : null;

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-3">
        <Link href="/workouts" aria-label="Назад" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight">{ex.name}</h1>
          <p className="text-sm text-muted">{ex.muscle} · {rows.length} трен.</p>
        </div>
      </header>

      <section className="card"><h2 className="font-semibold">Техника</h2><ExerciseGuide name={ex.name} open /></section>

      {rows.length === 0 && <p className="card text-muted">Это упражнение ещё не встречалось в тренировках с записанными подходами.</p>}

      {record != null && (
        <section className="card">
          <h2 className="font-semibold">{cardio ? "Время за тренировку" : "Расчётный максимум на 1 повтор"}</h2>
          <p className="mt-1 text-3xl font-bold tracking-tight">{n(record)} <span className="text-base font-medium text-muted">{cardio ? "мин — рекорд" : "кг — рекорд"}</span></p>
          {!cardio && <p className="text-sm text-muted">Оценка по формуле Эпли из подходов до 12 повторов. Это ориентир для сравнения тренировок, а не вес, который стоит пробовать поднять.</p>}
          {points.length >= 2 && (
            <div className="mt-3">
              <WeightChart points={points} target={null} unit={cardio ? "мин" : "кг"} subject={cardio ? "времени" : "расчётного максимума"} legend={null} />
            </div>
          )}
          {points.length < 2 && <p className="mt-2 text-sm text-muted">График появится после второй тренировки с этим упражнением.</p>}
        </section>
      )}

      {rows.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">История</h2>
          <ul className="mt-2 divide-y divide-line">
            {[...rows].reverse().slice(0, 40).map((r) => {
              const sets = [...r.workout_sets].sort((a, b) => a.position - b.position);
              const vol = volume(sets);
              return (
                <li key={r.workouts.id} className="py-2.5">
                  <Link href={`/workouts/${r.workouts.id}`} className="block">
                    <p className="text-sm text-muted">{formatDay(r.workouts.day)}{vol > 0 ? ` · тоннаж ${vol.toLocaleString("ru-RU")} кг` : ""}</p>
                    <p className="font-medium tabular-nums">{sets.map(formatSet).join(", ")}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
