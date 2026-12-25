import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { shiftDay, today } from "@/lib/dates";
import { daysWord, streak, type HabitKind } from "@/lib/habits";
import { Hero } from "@/components/hero";
import { archiveHabit, toggleHabit } from "../today-actions";
import { HabitForm } from "./form";

type Habit = { id: number; title: string; kind: HabitKind; start_day: string; habit_marks: { day: string }[] };

export default async function HabitsPage() {
  const supabase = await createClient();
  const now = today();
  const { data } = await supabase.from("habits").select("id,title,kind,start_day,habit_marks(day)").eq("archived", false).order("id");
  const habits = (data ?? []) as unknown as Habit[];
  const last14 = Array.from({ length: 14 }, (_, i) => shiftDay(now, i - 13));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link href="/" aria-label="Назад" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <Hero art="habits" title="Привычки" subtitle="Маленькие шаги каждый день" />
      </div>

      {habits.length === 0 && (
        <p className="card text-sm text-muted">
          Добавьте одну-две привычки. «Выработать» — отмечаете каждый день, когда сделали. «Избавиться» — отмечаете только срыв, а приложение считает дни без него.
        </p>
      )}

      {habits.map((h) => {
        const marks = h.habit_marks.map((m) => m.day);
        const n = streak(h.kind, marks, now, h.start_day);
        const marked = marks.includes(now);
        const set = new Set(marks);
        return (
          <section key={h.id} className="card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-muted">{h.kind === "build" ? "Выработать" : "Избавиться"}</p>
                <h2 className="font-semibold">{h.title}</h2>
                <p className="text-sm"><b className="text-accent">{n} {daysWord(n)}</b> {h.kind === "build" ? "подряд" : "без срыва"}</p>
              </div>
              <form action={toggleHabit}>
                <input type="hidden" name="id" value={h.id} />
                <button aria-pressed={marked}
                  className={`rounded-xl border px-3.5 py-2 text-sm font-semibold ${marked ? (h.kind === "build" ? "border-accent bg-accent text-on-accent" : "border-protein bg-protein text-white") : "border-line bg-surface text-accent"}`}>
                  {h.kind === "build" ? (marked ? "✓ Сделано" : "Отметить") : marked ? "Срыв отмечен" : "Был срыв"}
                </button>
              </form>
            </div>
            <ol className="mt-3 flex gap-1" aria-label="Последние 14 дней">
              {last14.map((d) => {
                const before = d < h.start_day;
                const on = set.has(d);
                const good = h.kind === "build" ? on : !on && !before;
                const bad = h.kind === "quit" && on;
                return (
                  <li key={d} title={d} className={`h-2.5 flex-1 rounded-full ${bad ? "bg-protein" : good ? "bg-accent" : "bg-line"}`}>
                    <span className="sr-only">{d}: {bad ? "срыв" : good ? "хорошо" : "нет отметки"}</span>
                  </li>
                );
              })}
            </ol>
            <form action={archiveHabit} className="mt-2 text-right">
              <input type="hidden" name="id" value={h.id} />
              <button className="py-1 text-xs font-medium text-muted">Убрать привычку</button>
            </form>
          </section>
        );
      })}

      <HabitForm count={habits.length} />
    </div>
  );
}
