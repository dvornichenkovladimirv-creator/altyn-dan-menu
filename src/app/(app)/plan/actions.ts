"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile, profileTargets } from "@/lib/profile";
import { nutritionFor } from "@/lib/recipes";
import { generatePlan, pickReplacement, styleBias, STYLES, type PlanRecipe, type PlanStyle } from "@/lib/plan";
import { shiftDay, today } from "@/lib/dates";
import type { Meal } from "@/lib/meals";

type Client = Awaited<ReturnType<typeof createClient>>;

type Ingredient = { foods: { name: string; category: string | null } | null };
const RED_MEAT = /^(Говядина|Говяж|Баран|Конина|Свин)/;

async function loadRecipes(supabase: Client, halalOnly: boolean, style: PlanStyle = "balanced"): Promise<(PlanRecipe & { title: string })[]> {
  const { data } = await supabase.from("recipes").select("id,title,meal,servings,recipe_ingredients(foods(name,category))").order("id");
  const rows = data ?? [];
  const nutrition = await nutritionFor(supabase, rows.map((r) => r.id as number));
  return rows.flatMap((r) => {
    const n = nutrition.get(r.id as number);
    if (!n || !(n.kcal > 0) || (halalOnly && !n.halal)) return [];
    const foods = (r.recipe_ingredients as unknown as Ingredient[]).flatMap((i) => (i.foods ? [i.foods] : []));
    const bias = styleBias(style, {
      kcal: n.kcal, protein: n.protein, carbs: n.carbs,
      fish: foods.some((f) => f.category === "Рыба и морепродукты"),
      legumes: foods.some((f) => f.category === "Бобовые"),
      oliveOil: foods.some((f) => f.name === "Масло оливковое"),
      redMeat: foods.some((f) => RED_MEAT.test(f.name)),
    });
    return [{ id: r.id as number, title: r.title as string, meal: r.meal as Meal, kcal: n.kcal, protein: n.protein, bias, yields: r.servings as number }];
  });
}

export async function createPlan(formData: FormData) {
  const days = formData.get("days") === "30" ? 30 : 7;
  const supabase = await createClient();
  const { profile } = await getProfile();
  const targets = profileTargets(profile);
  if (!profile || !targets) redirect("/profile");

  const styleInput = String(formData.get("style") ?? "balanced");
  const style: PlanStyle = styleInput in STYLES ? (styleInput as PlanStyle) : "balanced";
  const batch = formData.get("batch") === "on";
  const recipes = await loadRecipes(supabase, profile.halal, style);
  const start = today();
  const dayList = Array.from({ length: days }, (_, i) => shiftDay(start, i));
  const protein = Math.round(targets.final.protein * (style === "high_protein" ? 1.2 : 1));
  const items = generatePlan(recipes, dayList, { kcal: targets.final.kcal, protein }, Date.now() % 2147483647, { batch });

  const { data: plan } = await supabase.from("meal_plans")
    .insert({ start_day: start, days, kcal_target: targets.final.kcal, style, batch }).select("id").single();
  if (plan) await supabase.from("meal_plan_items").insert(items.map((i) => ({ ...i, leftover: i.leftover ?? false, plan_id: plan.id })));
  revalidatePath("/plan");
  redirect("/plan");
}

export async function deletePlan(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("meal_plans").delete().eq("id", Number(formData.get("id")) || 0);
  revalidatePath("/plan");
}

export async function replaceItem(formData: FormData) {
  const supabase = await createClient();
  const { data: item } = await supabase.from("meal_plan_items").select("id,plan_id,day,meal,recipe_id,servings,logged")
    .eq("id", Number(formData.get("id")) || 0).maybeSingle();
  if (!item || item.logged) return;
  const { profile } = await getProfile();
  const recipes = await loadRecipes(supabase, profile?.halal ?? false);
  const current = recipes.find((r) => r.id === item.recipe_id);

  // Не предлагаем блюда, которые уже стоят в этот день и в два соседних с каждой стороны.
  const { data: near } = await supabase.from("meal_plan_items").select("recipe_id").eq("plan_id", item.plan_id)
    .gte("day", shiftDay(item.day, -2)).lte("day", shiftDay(item.day, 2));
  const avoid = new Set((near ?? []).map((n) => n.recipe_id as number));
  const next = pickReplacement(recipes, { recipe_id: item.recipe_id, meal: item.meal as Meal, kcal: (current?.kcal ?? 400) * Number(item.servings) }, avoid);
  if (next) await supabase.from("meal_plan_items").update({ recipe_id: next.recipe.id, servings: next.servings, leftover: false }).eq("id", item.id);
  revalidatePath("/plan");
}

const r1 = (n: number) => Math.round(n * 10) / 10;

// Переносит ещё не записанные блюда дня в дневник.
export async function logDay(formData: FormData) {
  const supabase = await createClient();
  const planId = Number(formData.get("plan_id")) || 0;
  const day = String(formData.get("day") ?? "");
  const { data: items } = await supabase.from("meal_plan_items").select("id,meal,recipe_id,servings")
    .eq("plan_id", planId).eq("day", day).eq("logged", false);
  if (!items?.length) return;
  const ids = items.map((i) => i.recipe_id as number);
  const [{ data: recipes }, nutrition] = await Promise.all([
    supabase.from("recipes").select("id,title").in("id", ids), nutritionFor(supabase, ids),
  ]);
  const titles = new Map((recipes ?? []).map((r) => [r.id as number, r.title as string]));
  const rows = items.flatMap((i) => {
    const n = nutrition.get(i.recipe_id as number), s = Number(i.servings);
    if (!n) return [];
    return [{ day, meal: i.meal, recipe_id: i.recipe_id, title: titles.get(i.recipe_id as number) ?? "Блюдо", servings: s,
      kcal: r1(n.kcal * s), protein: r1(n.protein * s), fat: r1(n.fat * s), carbs: r1(n.carbs * s) }];
  });
  const { error } = await supabase.from("diary_entries").insert(rows);
  if (!error) await supabase.from("meal_plan_items").update({ logged: true }).in("id", items.map((i) => i.id));
  revalidatePath("/plan"); revalidatePath("/");
}
