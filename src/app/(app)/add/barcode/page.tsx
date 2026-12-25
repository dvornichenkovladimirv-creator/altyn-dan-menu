import Link from "next/link";
import { isDay, today } from "@/lib/dates";
import { isMeal } from "@/lib/meals";
import { Scanner } from "./scanner";

export default async function BarcodePage({ searchParams }: { searchParams: Promise<{ meal?: string; day?: string }> }) {
  const sp = await searchParams;
  const day = isDay(sp.day) ? sp.day : today();
  const meal = isMeal(sp.meal) ? sp.meal : "snack";
  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <Link href={`/add?day=${day}&meal=${meal}`} aria-label="Назад" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <h1 className="text-xl font-bold tracking-tight">Штрихкод</h1>
      </header>
      <Scanner day={day} meal={meal} />
    </div>
  );
}
