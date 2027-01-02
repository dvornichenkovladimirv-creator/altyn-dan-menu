"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ACTIVITY, GOAL, ageOn } from "@/lib/nutrition";
import { getProfile } from "@/lib/profile";
import { loadEnergy, type EnergyView } from "@/lib/energy-data";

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

// Принять норму по факту. Число считается заново на сервере, из формы не берётся.
export async function applyRealNorm() {
  await applyNorm((view) => view.suggested);
}

// Принять норму под цель со сроком.
export async function applyGoalNorm() {
  await applyNorm((view) => view.goal?.kcal ?? null);
}

async function applyNorm(pick: (view: EnergyView) => number | null) {
  const { profile } = await getProfile();
  const view = await loadEnergy(profile), kcal = view && pick(view);
  if (!profile || kcal == null) return;
  const supabase = await createClient();
  await supabase.from("profiles").update({ kcal_override: kcal, updated_at: new Date().toISOString() }).eq("id", profile.id);
  revalidatePath("/", "layout");
}

const REMINDERS_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/reminders`;

export async function saveSubscription(endpoint: string, p256dh: string, auth: string) {
  if (!/^https:\/\//.test(endpoint) || !p256dh || !auth || endpoint.length > 1000) return;
  const supabase = await createClient();
  await supabase.from("push_subscriptions").upsert({ endpoint, p256dh, auth }, { onConflict: "endpoint" });
  revalidatePath("/profile");
}

export async function removeSubscription(endpoint: string) {
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  revalidatePath("/profile");
}

export async function saveReminders(formData: FormData) {
  const hour = (name: string, fallback: number) => {
    const n = Number(formData.get(name));
    return Number.isInteger(n) && n >= 0 && n <= 23 ? n : fallback;
  };
  const step = Number(formData.get("water_step"));
  const from = hour("water_from", 9);
  const supabase = await createClient();
  await supabase.from("reminders").upsert({
    water_enabled: formData.get("water_enabled") === "on",
    water_from: from,
    water_to: Math.max(from, hour("water_to", 21)),
    water_step: [1, 2, 3].includes(step) ? step : 2,
    weight_enabled: formData.get("weight_enabled") === "on",
    weight_hour: hour("weight_hour", 8),
    sleep_enabled: formData.get("sleep_enabled") === "on",
    sleep_hour: hour("sleep_hour", 22),
    workout_enabled: formData.get("workout_enabled") === "on",
    workout_hour: hour("workout_hour", 18),
    weekly_enabled: formData.get("weekly_enabled") === "on",
    weekly_hour: hour("weekly_hour", 19),
    supp_enabled: formData.get("supp_enabled") === "on",
    supp_morning: hour("supp_morning", 9),
    supp_day: hour("supp_day", 13),
    supp_evening: hour("supp_evening", 21),
    updated_at: new Date().toISOString(),
  });
  revalidatePath("/profile");
}

// Тестовое уведомление на все устройства пользователя. Возвращает, сколько ушло.
export async function sendTestPush(): Promise<{ sent: number; failed: number } | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  try {
    const res = await fetch(REMINDERS_URL, { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` }, cache: "no-store", signal: AbortSignal.timeout(20000) });
    return res.ok ? ((await res.json()) as { sent: number; failed: number }) : null;
  } catch {
    return null;
  }
}

// Личный ключ для приёма данных с часов. Повторное создание заменяет старый ключ.
export async function createImportKey() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const key = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
  await supabase.from("import_keys").upsert({ user_id: auth.user.id, key, created_at: new Date().toISOString(), last_used_at: null, last_result: null }, { onConflict: "user_id" });
  revalidatePath("/profile");
}

export async function revokeImportKey() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await supabase.from("import_keys").delete().eq("user_id", auth.user.id);
  revalidatePath("/profile");
}
