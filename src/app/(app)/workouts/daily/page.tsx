import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/dates";
import { nextTip } from "@/lib/progress";
import { DAILY_SLUG, findProgram } from "@/lib/programs";
import { formatSet, type SetRow } from "@/lib/training";
import { RestTimer } from "../[id]/timer";
import { ExerciseGuide } from "../guide";
import { DailySets, DayLabel } from "./sets";

type DbSet = SetRow & { id: number; position: number };
type Row = { id: number; exercise_id: number; workouts: { id: number; day: string; title: string }; workout_sets: DbSet[] };
const str = (v: number | null) => (v == null ? "" : String(Number(v)).replace(".", ","));

// Ежедневная тренировка всегда готова: в базе она появляется с первым записанным подходом.
export default async function DailyPage() {
  const plan = findProgram(DAILY_SLUG)?.days[0];
  if (!plan) notFound();
  const now = today();
  const supabase = await createClient();
  const { data: found } = await supabase.from("exercises").select("id,name").is("owner_id", null).in("name", plan.items.map((i) => i.exercise));
  const ids = new Map((found ?? []).map((e) => [e.name as string, e.id as number]));
  const { data } = await supabase.from("workout_exercises")
    .select("id,exercise_id,workouts!inner(id,day,title),workout_sets(id,position,reps,weight_kg,minutes,distance_km)")
    .in("exercise_id", [...ids.values()]).lte("workouts.day", now).order("id", { ascending: false }).limit(200);
  const rows = ((data ?? []) as unknown as Row[]).sort((a, b) => b.workouts.day.localeCompare(a.workouts.day) || b.workouts.id - a.workouts.id);
  // Как и сервер при записи: сегодняшняя — самая ранняя тренировка дня с этим названием.
  const mine = rows.filter((r) => r.workouts.day === now && r.workouts.title === plan.title);
  const workoutId = mine.length ? Math.min(...mine.map((r) => r.workouts.id)) : null;
  const order = (list: DbSet[]) => [...list].sort((a, b) => a.position - b.position);

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-3">
        <Link href="/workouts" aria-label="Назад" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight">{plan.title}</h1>
          <p className="text-sm text-muted"><DayLabel day={now} /></p>
        </div>
      </header>
      <RestTimer seconds={60} />

      {plan.items.map((item, n) => {
        const id = ids.get(item.exercise);
        const sets = order(mine.filter((r) => r.exercise_id === id && r.workouts.id === workoutId).flatMap((r) => r.workout_sets));
        const before = rows.find((r) => r.exercise_id === id && r.workouts.id !== workoutId && r.workout_sets.length);
        const prev = before && order(before.workout_sets);
        const tip = prev ? nextTip(prev, item.plan, Math.round((Date.parse(now) - Date.parse(before.workouts.day)) / 86_400_000)) : null;
        const seed = sets[sets.length - 1] ?? prev?.[0];
        const last = !sets.length && tip?.set ? { a: str(tip.set.weight_kg), b: String(tip.set.reps) } : { a: str(seed?.weight_kg ?? null), b: seed?.reps != null ? String(seed.reps) : "" };
        return (
          <section key={item.exercise} className="card">
            {id ? <Link href={`/workouts/exercise/${id}`} className="font-semibold underline decoration-line underline-offset-4">{item.exercise}</Link> : <h2 className="font-semibold">{item.exercise}</h2>}
            <p className="text-sm"><span className="text-muted">План:</span> <b>{item.plan}</b></p>
            {prev && <p className="text-sm text-muted">Прошлый раз: {prev.map(formatSet).join(", ")}</p>}
            {tip && <p className="mt-1 rounded-xl bg-accent-soft px-3 py-2 text-sm"><b className="text-accent">Сегодня:</b> {tip.text}</p>}
            <ExerciseGuide name={item.exercise} />
            <DailySets day={now} item={n} workoutId={workoutId} sets={sets} last={last} />
          </section>
        );
      })}

      <p className="text-xs text-muted">Записывайте подходы сразу, связь не нужна. Тренировка попадёт в журнал с первым подходом.</p>
      {workoutId && <Link href={`/workouts/${workoutId}`} className="block text-center text-sm font-semibold text-accent">Добавить упражнение или заметку</Link>}
    </div>
  );
}
