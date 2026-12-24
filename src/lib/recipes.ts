import type { SupabaseClient } from "@supabase/supabase-js";

export type Nutrition = { kcal: number; protein: number; fat: number; carbs: number; halal: boolean };

// БЖУ блюд на порцию из представления recipe_nutrition, по идентификатору блюда.
export async function nutritionFor(supabase: SupabaseClient, ids: number[]): Promise<Map<number, Nutrition>> {
  const map = new Map<number, Nutrition>();
  if (!ids.length) return map;
  const { data } = await supabase.from("recipe_nutrition").select("recipe_id,kcal,protein,fat,carbs,halal").in("recipe_id", ids);
  for (const n of data ?? [])
    map.set(n.recipe_id, { kcal: Number(n.kcal), protein: Number(n.protein), fat: Number(n.fat), carbs: Number(n.carbs), halal: n.halal });
  return map;
}
