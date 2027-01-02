import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDay, today } from "@/lib/dates";
import { formatSet, volume, type SetRow } from "@/lib/training";
import { nextTip } from "@/lib/progress";
import { deleteSet, deleteWorkout, removeExercise } from "../actions";
import { ExercisePicker, SetForm, WorkoutMeta } from "./forms";
import { RestTimer } from "./timer";
import { ExerciseGuide } from "../guide";
import { PROGRAMS, planReps } from "@/lib/programs";

type DbSet = SetRow & { id: number; position: number };
type Item = { id: number; position: number; plan: string | null; exercise_id: number; exercises: { name: string; kind: "strength" | "cardio" } | null; workout_sets: DbSet[] };
const str = (v: number | null) => (v == null ? "" : String(Number(v)).replace(".", ","));

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: w } = await supabase.from("workouts")
    .select("id,day,title,note,circuit_rounds,rest_seconds,workout_exercises(id,position,plan,exercise_id,exercises(name,kind),workout_sets(id,position,reps,weight_kg,minutes,distance_km))")
    .eq("id", Number(id) || 0).maybeSingle();
  if (!w) notFound();
  const items = ([...(w.workout_exercises as unknown as Item[])]).sort((a, b) => a.position - b.position);

  // «Прошлый раз»: подходы из последней более ранней тренировки с тем же упражнением.
  const ids = [...new Set(items.map((i) => i.exercise_id))];
  const previous = new Map<number, DbSet[]>();
  const previousDay = new Map<number, string>();
  if (ids.length) {
    const { data: prev } = await supabase.from("workout_exercises")
      .select("exercise_id,workouts!inner(id,day),workout_sets(id,position,reps,weight_kg,minutes,distance_km)")
      .in("exercise_id", ids).neq("workout_id", w.id).lte("workouts.day", w.day).limit(200);
    const rows = (prev ?? []) as unknown as { exercise_id: number; workouts: { id: number; day: string }; workout_sets: DbSet[] }[];
    rows.sort((a, b) => b.workouts.day.localeCompare(a.workouts.day) || b.workouts.id - a.workouts.id);
    for (const r of rows) if (!previous.has(r.exercise_id) && r.workout_sets.length) {
      previous.set(r.exercise_id, [...r.workout_sets].sort((a, b) => a.position - b.position));
      previousDay.set(r.exercise_id, r.workouts.day);
    }
  }

  const { data: catalog } = await supabase.from("exercises").select("id,name,muscle,kind,owner_id").order("id");
  const exercises = (catalog ?? []).map((e) => ({ id: e.id as number, name: e.name as string, muscle: e.muscle as string, kind: e.kind as string, own: e.owner_id != null }));
  const video = PROGRAMS.find((p) => p.days.some((d) => d.title === w.title))?.video;
  const total = volume(items.flatMap((i) => i.workout_sets));

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-3">
        <Link href="/workouts" aria-label="Назад" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight">{w.title}</h1>
          <p className="text-sm text-muted">{formatDay(w.day)}{total > 0 ? ` · тоннаж ${total.toLocaleString("ru-RU")} кг` : ""}</p>
          {w.note && <p className="mt-1 text-sm">{w.note}</p>}
        </div>
      </header>

      {w.circuit_rounds && (
        <section className="card">
          <h2 className="font-semibold">Круговая тренировка · {w.circuit_rounds} круга</h2>
          <p className="text-sm text-muted">
            Выполняйте упражнения подряд сверху вниз — это один круг. Внутри круга отдыхайте, только если отдых указан в плане. После круга отдохните и повторите.
            Записывайте по одному подходу каждого упражнения за круг: повторы уже подставлены, остаётся нажать «+».
          </p>
          {video && <a href={video} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-accent">Видео автора ›</a>}
        </section>
      )}
      {items.length > 0 && <RestTimer seconds={w.rest_seconds ?? 90} />}

      {items.map((item) => {
        const kind = item.exercises?.kind ?? "strength";
        const sets = [...item.workout_sets].sort((a, b) => a.position - b.position);
        const prev = previous.get(item.exercise_id);
        const seed = sets[sets.length - 1] ?? prev?.[sets.length] ?? prev?.[prev.length - 1];
        const daysAgo = Math.round((Date.parse(w.day) - Date.parse(previousDay.get(item.exercise_id) ?? w.day)) / 86_400_000);
        const tip = prev ? nextTip(prev, item.plan, daysAgo) : null;
        // Пока подходов нет, форму заполняем подсказкой; дальше — последним записанным подходом.
        const last = !sets.length && tip?.set && kind !== "cardio" ? { a: str(tip.set.weight_kg), b: String(tip.set.reps) } : kind === "cardio" ? { a: str(seed?.minutes ?? null), b: str(seed?.distance_km ?? null) }
          : { a: str(seed?.weight_kg ?? null), b: String(seed?.reps ?? (w.circuit_rounds ? planReps(item.plan) : null) ?? "") };
        return (
          <section key={item.id} className="card">
            <div className="flex items-start justify-between gap-2">
              <Link href={`/workouts/exercise/${item.exercise_id}`} className="font-semibold underline decoration-line underline-offset-4">{item.exercises?.name}</Link>
              <form action={removeExercise}>
                <input type="hidden" name="id" value={item.id} /><input type="hidden" name="workout_id" value={w.id} />
                <button aria-label={`Убрать упражнение: ${item.exercises?.name}`} className="grid size-8 place-items-center rounded-full text-xl text-muted">×</button>
              </form>
            </div>
            {item.plan && <p className="text-sm"><span className="text-muted">План:</span> <b>{item.plan}</b></p>}
            {prev && <p className="text-sm text-muted">Прошлый раз: {prev.map(formatSet).join(", ")}</p>}
            {tip && <p className="mt-1 rounded-xl bg-accent-soft px-3 py-2 text-sm"><b className="text-accent">Сегодня:</b> {tip.text}</p>}
            <ExerciseGuide name={item.exercises?.name ?? ""} />
            {sets.length > 0 && (
              <ol className="mt-2 divide-y divide-line">
                {sets.map((s, i) => (
                  <li key={s.id} className="flex items-center justify-between py-1.5">
                    <span><span className="mr-3 inline-block w-5 text-sm text-muted">{i + 1}</span><b className="tabular-nums">{formatSet(s)}</b></span>
                    <form action={deleteSet}>
                      <input type="hidden" name="id" value={s.id} /><input type="hidden" name="workout_id" value={w.id} />
                      <button aria-label={`Удалить подход ${i + 1}`} className="grid size-8 place-items-center rounded-full text-lg text-muted">×</button>
                    </form>
                  </li>
                ))}
              </ol>
            )}
            <SetForm key={sets.length} weId={item.id} kind={kind} last={last} done={sets.length} />
          </section>
        );
      })}

      {previous.size > 0 && <p className="text-xs text-muted">«Сегодня» — подсказка по прошлой тренировке. При боли, болезни или плохом сне просто повторите прошлый результат.</p>}

      <ExercisePicker key={items.length} workoutId={w.id} exercises={exercises} open={items.length === 0} />

      <details className="card">
        <summary className="cursor-pointer font-semibold">Название, дата, заметка</summary>
        <WorkoutMeta id={w.id} title={w.title} day={w.day} note={w.note ?? ""} max={today()} />
        <form action={deleteWorkout} className="mt-3">
          <input type="hidden" name="id" value={w.id} />
          <button className="w-full py-2 text-sm font-semibold text-protein">Удалить тренировку</button>
        </form>
      </details>
    </div>
  );
}
