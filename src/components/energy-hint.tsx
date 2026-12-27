import Link from "next/link";
import { fmt } from "@/lib/meals";
import { loadEnergy } from "@/lib/energy-data";
import type { Profile } from "@/lib/profile";

// Подсказка на главном: норма по факту посчитана и заметно (от 5 %) отличается от текущей.
export async function EnergyHint({ profile }: { profile: Profile }) {
  const view = await loadEnergy(profile);
  if (view?.suggested == null || Math.abs(view.suggested - view.current) / view.current < 0.05) return null;
  return (
    <Link href="/profile#energy" className="flex items-center justify-between gap-3 rounded-2xl border border-accent/60 bg-accent-soft px-4 py-3 text-sm">
      <span><b>По вашим данным норма — {fmt(view.suggested)} ккал</b>, сейчас стоит {fmt(view.current)}.</span>
      <span className="shrink-0 font-semibold text-accent">Посмотреть</span>
    </Link>
  );
}
