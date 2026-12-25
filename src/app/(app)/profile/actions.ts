"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ACTIVITY, GOAL, ageOn } from "@/lib/nutrition";

export type ProfileState = { error?: string; values?: Record<string, string> };

function num(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export async function saveProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const values = Object.fromEntries(
    [...formData.entries()].filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  const fail = (error: string): ProfileState => ({ error, values });

  const sex = values.sex;
  const birth = values.birth_date;
  const height = num(formData.get("height_cm"));
  const weight = num(formData.get("weight_kg"));

  if (sex !== "male" && sex !== "female") return fail("Выберите пол");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth ?? "")) return fail("Укажите дату рождения");
  const age = ageOn(birth);
  if (age < 14 || age > 100) return fail("Возраст должен быть от 14 до 100 лет");
  if (height == null || Number.isNaN(height) || height < 100 || height > 250) return fail("Рост — от 100 до 250 см");
  if (weight == null || Number.isNaN(weight) || weight < 30 || weight > 300) return fail("Вес — от 30 до 300 кг");
  if (!(values.activity in ACTIVITY)) return fail("Выберите уровень активности");
  if (!(values.goal in GOAL)) return fail("Выберите цель");

  const limits = {
    kcal_override: [800, 6000, "Калории"],
    protein_override: [0, 500, "Белки"],
    fat_override: [0, 300, "Жиры"],
    carbs_override: [0, 1000, "Углеводы"],
  } as const;
  const overrides: Record<string, number | null> = {};
  for (const [key, [min, max, label]] of Object.entries(limits)) {
    const n = num(formData.get(key));
    if (n != null && (Number.isNaN(n) || n < min || n > max)) return fail(`${label}: от ${min} до ${max}`);
    overrides[key] = n == null ? null : Math.round(n);
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { error } = await supabase.from("profiles").upsert({
    id: auth.user.id,
    name: values.name?.trim() || null,
    sex,
    birth_date: birth,
    height_cm: height,
    weight_kg: weight,
    activity: values.activity,
    goal: values.goal,
    halal: formData.get("halal") === "on",
    ...overrides,
    updated_at: new Date().toISOString(),
  });
  if (error) return fail("Не удалось сохранить. Попробуйте ещё раз");

  revalidatePath("/", "layout");
  redirect("/");
}
