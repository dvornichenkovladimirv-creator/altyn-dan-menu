import Link from "next/link";
import { applyRealNorm } from "@/app/(app)/profile/actions";
import { fmt } from "@/lib/meals";
import { loadEnergy } from "@/lib/energy-data";
import { NORM_STEP } from "@/lib/goal";
import type { Profile } from "@/lib/profile";

// Подсказка на главном: норма по факту заметно отличается от текущей — от 5 %, а при цели со сроком от того же шага, что и в карточке цели.
export async function EnergyHint({ profile }: { profile: Profile }) {
  const view = await loadEnergy(profile);
  if (view?.suggested == null) return null;
  const goal = view.goal?.kcal != null ? view.goal : null;
  if (Math.abs(view.suggested - view.current) < (goal ? NORM_STEP : view.current * 0.05)) return null;
  const why = !goal || goal.state === "on" ? "По вашим данным" : goal.state === "done" ? "Цель достигнута, для удержания веса"
    : goal.state === "behind" ? `Отстаёте от цели на ${fmt(goal.gapKg, 1)} кг, чтобы успеть` : `Опережаете цель на ${fmt(goal.gapKg, 1)} кг, теперь хватит`;
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-accent/60 bg-accent-soft px-4 py-3 text-sm">
      <Link href={goal ? "/body" : "/profile#energy"} className="min-w-0"><b>{why}: норма {fmt(view.suggested)} ккал.</b> Сейчас {fmt(view.current)}. <span className="text-accent underline underline-offset-4">Почему</span></Link>
      <form action={applyRealNorm} className="shrink-0"><button className="rounded-xl bg-accent px-3 py-2.5 font-semibold text-on-accent">Применить</button></form>
    </div>
  );
}
