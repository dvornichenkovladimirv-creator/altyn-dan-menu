import { createClient } from "@/lib/supabase/server";
import { applyOverrides, calcTargets, type Activity, type Body, type Goal, type Sex } from "@/lib/nutrition";
import type { GoalPlan } from "@/lib/goal";

export type Profile = {
  id: string;
  name: string | null;
  sex: Sex | null;
  birth_date: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  activity: Activity | null;
  goal: Goal | null;
  halal: boolean;
  kcal_override: number | null;
  protein_override: number | null;
  fat_override: number | null;
  carbs_override: number | null;
  target_weight_kg: number | null;
  target_date: string | null;
  goal_start_day: string | null;
  goal_start_kg: number | null;
};

export async function getProfile(): Promise<{ email: string; profile: Profile | null }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { email: "", profile: null };
  const { data } = await supabase.from("profiles").select("*").eq("id", auth.user.id).maybeSingle();
  return { email: auth.user.email ?? "", profile: (data as Profile | null) ?? null };
}

export function toBody(p: Profile | null): Body | null {
  if (!p?.sex || !p.birth_date || !p.height_cm || !p.weight_kg || !p.activity || !p.goal) return null;
  return {
    sex: p.sex,
    birthDate: p.birth_date,
    heightCm: Number(p.height_cm),
    weightKg: Number(p.weight_kg),
    activity: p.activity,
    goal: p.goal,
  };
}

// Цель со сроком, если она задана полностью.
export function goalPlan(p: Profile | null): GoalPlan | null {
  if (p?.target_weight_kg == null || !p.target_date || !p.goal_start_day || p.goal_start_kg == null) return null;
  return { startDay: p.goal_start_day, startKg: Number(p.goal_start_kg), targetDay: p.target_date, targetKg: Number(p.target_weight_kg) };
}

export function profileTargets(p: Profile | null) {
  const body = toBody(p);
  if (!body || !p) return null;
  const calc = calcTargets(body);
  const final = applyOverrides(calc, {
    kcal: p.kcal_override,
    protein: p.protein_override,
    fat: p.fat_override,
    carbs: p.carbs_override,
  });
  const manual = [p.kcal_override, p.protein_override, p.fat_override, p.carbs_override].some((v) => v != null);
  return { calc, final, manual };
}
