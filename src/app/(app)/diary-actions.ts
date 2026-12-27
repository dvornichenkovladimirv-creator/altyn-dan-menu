"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isDay, shiftDay, today } from "@/lib/dates";
import { isMeal } from "@/lib/meals";
import { isBarcode } from "@/lib/off";
import { rescale, step, type DiaryEntry } from "@/lib/diary";

export type FormState = { error?: string; values?: Record<string, string> };

function num(v: FormDataEntryValue | null): number {
  const s = String(v ?? "").trim().replace(",", ".");
  return s ? Number(s) : NaN;
}

function target(formData: FormData) {
  const day = formData.get("day");
  const meal = formData.get("meal");
  return { day: isDay(day) ? day : today(), meal: isMeal(meal) ? meal : null };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export async function addFoodEntry(_prev: FormState, formData: FormData): Promise<FormState> {
  const { day, meal } = target(formData);
  const grams = num(formData.get("grams"));
  const foodId = Number(formData.get("food_id"));
  if (!meal) return { error: "Выберите приём пищи" };
  if (!(grams > 0 && grams <= 5000)) return { error: "Вес — от 1 до 5000 г" };

  const supabase = await createClient();
  // БЖУ берём из базы, а не из формы.
  const { data: food } = await supabase.from("foods").select("id,name,kcal,protein,fat,carbs").eq("id", foodId).maybeSingle();
  if (!food) return { error: "Продукт не найден" };

  const k = grams / 100;
  const { error } = await supabase.from("diary_entries").insert({
    day, meal, food_id: food.id, title: food.name, grams,
    kcal: r1(food.kcal * k), protein: r1(food.protein * k), fat: r1(food.fat * k), carbs: r1(food.carbs * k),
  });
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз" };
  revalidatePath("/");
  redirect(`/?day=${day}`);
}

export async function addRecipeEntry(_prev: FormState, formData: FormData): Promise<FormState> {
  const { day, meal } = target(formData);
  const servings = num(formData.get("servings"));
  const recipeId = Number(formData.get("recipe_id"));
  if (!meal) return { error: "Выберите приём пищи" };
  if (!(servings > 0 && servings <= 20)) return { error: "Порций — от 0,25 до 20" };

  const supabase = await createClient();
  const [{ data: recipe }, { data: n }] = await Promise.all([
    supabase.from("recipes").select("id,title").eq("id", recipeId).maybeSingle(),
    supabase.from("recipe_nutrition").select("kcal,protein,fat,carbs").eq("recipe_id", recipeId).maybeSingle(),
  ]);
  if (!recipe || !n) return { error: "Блюдо не найдено" };

  const { error } = await supabase.from("diary_entries").insert({
    day, meal, recipe_id: recipe.id, title: recipe.title, servings,
    kcal: r1(n.kcal * servings), protein: r1(n.protein * servings), fat: r1(n.fat * servings), carbs: r1(n.carbs * servings),
  });
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз" };
  revalidatePath("/");
  redirect(`/?day=${day}`);
}

export async function deleteEntry(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("diary_entries").delete().eq("id", Number(formData.get("id")));
  revalidatePath("/");
}

export async function createFood(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const fail = (error: string): FormState => ({ error, values });
  const name = (values.name ?? "").trim();
  const [kcal, protein, fat, carbs] = ["kcal", "protein", "fat", "carbs"].map((k) => num(formData.get(k)));

  if (name.length < 2 || name.length > 120) return fail("Название — от 2 до 120 символов");
  if (!(kcal >= 0 && kcal <= 950)) return fail("Калории на 100 г — от 0 до 950");
  for (const [label, v] of [["Белки", protein], ["Жиры", fat], ["Углеводы", carbs]] as const)
    if (!(v >= 0 && v <= 100)) return fail(`${label} на 100 г — от 0 до 100`);
  if (protein + fat + carbs > 100) return fail("Сумма белков, жиров и углеводов не может быть больше 100 г");

  // Необязательные: пустое поле — «нет данных», а не ноль.
  const [fiber, sugar, salt] = ["fiber", "sugar", "salt"].map((k) => (values[k]?.trim() ? num(formData.get(k)) : null));
  for (const [label, v] of [["Клетчатка", fiber], ["Сахар", sugar], ["Соль", salt]] as const)
    if (v != null && !(v >= 0 && v <= 100)) return fail(`${label} на 100 г — от 0 до 100 или пусто`);
  if (sugar != null && sugar > carbs) return fail("Сахара не может быть больше, чем углеводов");

  const supabase = await createClient();
  const { data, error } = await supabase.from("foods")
    .insert({
      name, kcal, protein, fat, carbs, fiber, sugar, salt, halal: formData.get("not_halal") !== "on", category: "Мои продукты",
      source_ref: isBarcode(values.barcode) ? values.barcode : null,
    })
    .select("id").single();
  if (error || !data) return fail("Не удалось сохранить. Попробуйте ещё раз");

  const { day, meal } = target(formData);
  redirect(`/add/food/${data.id}?day=${day}${meal ? `&meal=${meal}` : ""}`);
}

// Копирует вчерашний приём пищи в выбранный день: те же продукты, вес и БЖУ.
export async function repeatYesterday(formData: FormData) {
  const { day, meal } = target(formData);
  if (!meal) return;
  const supabase = await createClient();
  const { data: rows } = await supabase.from("diary_entries")
    .select("food_id,recipe_id,title,grams,servings,kcal,protein,fat,carbs,fiber,sugar,salt").eq("day", shiftDay(day, -1)).eq("meal", meal).order("id");
  if (!rows?.length) return;
  await supabase.from("diary_entries").insert(rows.map((r) => ({ ...r, day, meal })));
  revalidatePath("/");
}

const ENTRY_FIELDS = "id,grams,servings,base_amount,kcal,protein,fat,carbs";

// «−» и «+» у записи: на одну порцию меньше или больше.
export async function stepEntry(formData: FormData) {
  const supabase = await createClient();
  const id = Number(formData.get("id"));
  const { data } = await supabase.from("diary_entries").select(ENTRY_FIELDS).eq("id", id).maybeSingle();
  if (!data) return;
  const patch = step(data as DiaryEntry, formData.get("dir") === "-1" ? -1 : 1);
  if (patch) await supabase.from("diary_entries").update(patch).eq("id", id);
  revalidatePath("/");
}

// Точное количество: граммы для продукта, порции для блюда.
export async function setEntryAmount(formData: FormData) {
  const supabase = await createClient();
  const id = Number(formData.get("id"));
  const { data } = await supabase.from("diary_entries").select(ENTRY_FIELDS).eq("id", id).maybeSingle();
  if (!data) return;
  const patch = rescale(data as DiaryEntry, num(formData.get("amount")));
  if (patch) await supabase.from("diary_entries").update(patch).eq("id", id);
  revalidatePath("/");
}

// Быстрое добавление из списка «Часто едите»: тот же продукт с обычной порцией, без экрана ввода.
export async function quickAddFood(formData: FormData) {
  await addFoodEntry({}, formData);
}

// Быстрое добавление одной порции своего блюда.
export async function quickAddDish(formData: FormData) {
  formData.set("servings", "1");
  await addRecipeEntry({}, formData);
}

// Перенос записи в другой приём пищи того же дня.
export async function moveEntry(formData: FormData) {
  const meal = formData.get("meal");
  if (!isMeal(meal)) return;
  const supabase = await createClient();
  await supabase.from("diary_entries").update({ meal }).eq("id", Number(formData.get("id")));
  revalidatePath("/");
}
