import Link from "next/link";
import { isDay, today } from "@/lib/dates";
import { isMeal } from "@/lib/meals";
import { Recognizer } from "../photo/recognizer";

// Разбор описания занимает несколько секунд дольше обычного запроса.
export const maxDuration = 60;

export default async function TextPage({ searchParams }: { searchParams: Promise<{ meal?: string; day?: string; text?: string; note?: string }> }) {
  const sp = await searchParams;
  const day = isDay(sp.day) ? sp.day : today();
  const meal = isMeal(sp.meal) ? sp.meal : "snack";
  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <Link href={`/add?day=${day}&meal=${meal}`} aria-label="Назад" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <h1 className="text-xl font-bold tracking-tight">Еда словами</h1>
      </header>
      <Recognizer day={day} meal={meal} mode="text" initialText={String(sp.text ?? "").slice(0, 1000)} noteId={sp.note} />
    </div>
  );
}
