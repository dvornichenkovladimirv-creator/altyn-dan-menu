import { createClient } from "@/lib/supabase/server";
import { shiftDay, today } from "@/lib/dates";
import { kcalFor } from "@/lib/nutrition";
import { goalPlan, profileTargets, toBody, type Profile } from "@/lib/profile";
import { realEnergy, type Energy } from "@/lib/energy";
import { goalKcal, type GoalKcal } from "@/lib/goal";
import { trend } from "@/lib/weight";

// goal — норма под цель со сроком: от расхода по факту, а пока его нет — от формулы.
export type EnergyView = { energy: Energy; formula: number; suggested: number | null; current: number; goal: GoalKcal | null };

// Расход по дневнику и весу за четыре недели; suggested — норма по факту: под срок цели, а без срока — под общую цель из профиля.
export async function loadEnergy(profile: Profile | null): Promise<EnergyView | null> {
  const body = toBody(profile), targets = profileTargets(profile);
  if (!body || !targets) return null;
  const supabase = await createClient();
  const now = today(), since = shiftDay(now, -28), plan = goalPlan(profile);
  const [weights, food] = await Promise.all([
    supabase.from("weight_entries").select("day,kg").gte("day", shiftDay(now, -60)).lte("day", now).order("day"),
    supabase.from("diary_entries").select("day,kcal").gte("day", since).lt("day", now).limit(1000),
  ]);
  const byDay = new Map<string, number>();
  for (const e of food.data ?? []) byDay.set(e.day as string, (byDay.get(e.day as string) ?? 0) + Number(e.kcal));
  const points = (weights.data ?? []).map((w) => ({ day: w.day as string, kg: Number(w.kg) }));
  const energy = realEnergy(
    points,
    [...byDay].map(([day, kcal]) => ({ day, kcal })), now, targets.calc.bmr, targets.calc.tdee,
  );
  // По старому взвешиванию норму не меняем.
  const last = points[points.length - 1];
  const goal = plan && last && last.day >= shiftDay(now, -14)
    ? goalKcal(plan, trend(points)[points.length - 1], now, energy.status === "ready" ? energy.tdee : targets.calc.tdee, body.sex) : null;
  return {
    goal, energy, formula: targets.calc.tdee, current: targets.final.kcal,
    suggested: energy.status === "ready" ? goal?.kcal ?? kcalFor(energy.tdee, body.goal, body.sex) : null,
  };
}
