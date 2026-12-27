"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { MAX_ROWS, mergeRows, type DishRow } from "@/lib/my-dish";

export async function searchFoods(query: string): Promise<DishRow[]> {
  const q = String(query ?? "").trim().slice(0, 60);
  if (q.length < 2) return [];
  const { profile } = await getProfile();
  const supabase = await createClient();
  let request = supabase.from("foods").select("id,name,kcal,protein,fat,carbs").ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`).order("name").limit(15);
  if (profile?.halal) request = request.eq("halal", true);
  const { data } = await request;
  return (data ?? []).map((f) => ({ food_id: f.id as number, name: f.name as string, grams: 100, kcal: Number(f.kcal), protein: Number(f.protein), fat: Number(f.fat), carbs: Number(f.carbs) }));
}

const extra = z.number().min(0).max(100).nullish();
const Dish = z.object({
  id: z.number().int().positive().nullable(),
  title: z.string().trim().min(2, "Название — от 2 символов").max(120),
  meal: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  servings: z.number().int("Порций — целое число").min(1, "Порций — от 1 до 20").max(20, "Порций — от 1 до 20"),
  rows: z.array(z.object({
    food_id: z.number().int().positive().nullable(), name: z.string().trim().min(2).max(120),
    grams: z.number().gt(0, "Вес каждого продукта — больше нуля").max(10000, "Вес продукта — не больше 10 кг"),
    kcal: z.number().min(0).max(950), protein: z.number().min(0).max(100), fat: z.number().min(0).max(100), carbs: z.number().min(0).max(100),
    fiber: extra, sugar: extra, salt: extra,
  })).min(1, "Добавьте хотя бы один продукт").max(MAX_ROWS, `Не больше ${MAX_ROWS} продуктов`),
});

// Создаёт или меняет своё блюдо. Чужие и общие блюда закрыты правилами базы.
export async function saveDish(input: unknown): Promise<{ error: string }> {
  const parsed = Dish.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Проверьте данные" };
  const { id, title, meal, servings } = parsed.data;
  const rows = mergeRows(parsed.data.rows);
  const failed = { error: "Не удалось сохранить. Попробуйте ещё раз" };
  const supabase = await createClient();

  // Позиции из фото и описаний своего продукта не имеют — заводим его.
  const fresh = rows.filter((r) => r.food_id == null);
  if (fresh.length) {
    const { data, error } = await supabase.from("foods")
      .insert(fresh.map((r) => ({ name: r.name, kcal: r.kcal, protein: r.protein, fat: r.fat, carbs: r.carbs, fiber: r.fiber ?? null, sugar: r.sugar ?? null, salt: r.salt ?? null, category: "Мои продукты" }))).select("id,name,kcal");
    if (error || data?.length !== fresh.length) return failed;
    fresh.forEach((r, i) => { r.food_id = data[i].id as number; });
  }

  let recipeId = id;
  if (recipeId) {
    const { data } = await supabase.from("recipes").update({ title, meal, servings }).eq("id", recipeId).not("owner_id", "is", null).select("id").maybeSingle();
    if (!data) return { error: "Это блюдо нельзя изменить" };
  } else {
    const { data } = await supabase.from("recipes").insert({ title, meal, servings }).select("id").single();
    if (!data) return failed;
    recipeId = data.id as number;
  }

  const { error } = await supabase.from("recipe_ingredients")
    .upsert(rows.map((r, position) => ({ recipe_id: recipeId, food_id: r.food_id, grams: r.grams, position })), { onConflict: "recipe_id,food_id" });
  if (error) {
    if (!id) await supabase.from("recipes").delete().eq("id", recipeId); // пустое блюдо не оставляем
    return failed;
  }
  if (id) await supabase.from("recipe_ingredients").delete().eq("recipe_id", recipeId).not("food_id", "in", `(${rows.map((r) => r.food_id).join(",")})`);

  revalidatePath("/recipes");
  redirect(`/recipes/${recipeId}`);
}

export async function deleteDish(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("recipes").delete().eq("id", Number(formData.get("id"))).not("owner_id", "is", null);
  revalidatePath("/recipes");
  redirect("/recipes");
}
