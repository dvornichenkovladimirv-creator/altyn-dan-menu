import Link from "next/link";
import { startProgramDay } from "@/app/(app)/workouts/actions";
import { DAILY_SLUG, SWAP_SLUG, findProgram } from "@/lib/programs";

// Кнопка сегодняшней тренировки: ежедневная или её замена. done — уже начатая сегодня.
export function DailyAction({ done, swap, className }: { done?: { id: number; title: string }; swap: boolean; className: string }) {
  const open = `${className} border border-accent !bg-surface !text-accent !shadow-none`;
  if (done) return <Link href={done.title === findProgram(DAILY_SLUG)?.days[0].title ? "/workouts/daily" : `/workouts/${done.id}`} className={open}>Открыть ✓</Link>;
  if (!swap) return <Link href="/workouts/daily" className={className}>Начать</Link>;
  return (
    <form action={startProgramDay} className="shrink-0">
      <input type="hidden" name="slug" value={SWAP_SLUG} /><input type="hidden" name="day" value="0" />
      <button className={className}>Начать</button>
    </form>
  );
}
