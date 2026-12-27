import { createClient } from "@/lib/supabase/server";
import { shiftDay, today } from "@/lib/dates";
import { kcalFor } from "@/lib/nutrition";
import { profileTargets, toBody, type Profile } from "@/lib/profile";
import { realEnergy, type Energy } from "@/lib/energy";

export type EnergyView = { energy: Energy; formula: number; suggested: number | null; current: number };

// Расход по дневнику и весу за четыре недели; suggested — норма по факту с учётом цели.
export async function loadEnergy(profile: Profile | null): Promise<EnergyView | null> {
  const body = toBody(profile), targets = profileTargets(profile);
  if (!body || !targets) return null;
  const supabase = await createClient();
  const now = today(), since = shiftDay(now, -28);
  const [weights, food] = await Promise.all([
    supabase.from("weight_entries").select("day,kg").gte("day", since).lte("day", now).order("day"),
    supabase.from("diary_entries").select("day,kcal").gte("day", since).lt("day", now).limit(1000),
  ]);
  const byDay = new Map<string, number>();
  for (const e of food.data ?? []) byDay.set(e.day as string, (byDay.get(e.day as string) ?? 0) + Number(e.kcal));
  const energy = realEnergy(
    (weights.data ?? []).map((w) => ({ day: w.day as string, kg: Number(w.kg) })),
    [...byDay].map(([day, kcal]) => ({ day, kcal })), now, targets.calc.bmr, targets.calc.tdee,
  );
  return {
    energy, formula: targets.calc.tdee, current: targets.final.kcal,
    suggested: energy.status === "ready" ? kcalFor(energy.tdee, body.goal, body.sex) : null,
  };
}
