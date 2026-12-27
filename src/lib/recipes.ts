import type { SupabaseClient } from "@supabase/supabase-js";
import { extrasOf, type Extras } from "./extras";

export type Nutrition = { kcal: number; protein: number; fat: number; carbs: number; halal: boolean } & Extras;

// БЖУ блюд на порцию из представления recipe_nutrition, по идентификатору блюда.
export async function nutritionFor(supabase: SupabaseClient, ids: number[]): Promise<Map<number, Nutrition>> {
  const map = new Map<number, Nutrition>();
  if (!ids.length) return map;
  const { data } = await supabase.from("recipe_nutrition").select("recipe_id,kcal,protein,fat,carbs,halal,fiber,sugar,salt").in("recipe_id", ids);
  for (const n of data ?? [])
    map.set(n.recipe_id, { kcal: Number(n.kcal), protein: Number(n.protein), fat: Number(n.fat), carbs: Number(n.carbs), halal: n.halal, ...extrasOf(n) });
  return map;
}
