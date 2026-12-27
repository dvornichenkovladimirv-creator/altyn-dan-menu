"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isDay, shiftDay, today } from "@/lib/dates";
import { getProfile } from "@/lib/profile";
import { earliestDay } from "@/lib/goal";
import { trend } from "@/lib/weight";
import { estimateBodyFat } from "@/lib/body-fat";

export type BodyState = { error?: string; ok?: boolean };

const num = (v: FormDataEntryValue | null): number | null => {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};
const dayOf = (formData: FormData) => { const d = formData.get("day"); return isDay(d) && d <= today() ? d : null; };

export async function saveWeight(_prev: BodyState, formData: FormData): Promise<BodyState> {
  const day = dayOf(formData);
  const kg = num(formData.get("kg"));
  if (!day) return { error: "Укажите дату не позже сегодняшней" };
  if (kg == null || Number.isNaN(kg) || kg < 30 || kg > 300) return { error: "Вес — от 30 до 300 кг" };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Войдите заново" };
  const { error } = await supabase.from("weight_entries").upsert({ user_id: auth.user.id, day, kg }, { onConflict: "user_id,day" });
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз" };

  // Норма калорий считается от актуального веса: в профиль идёт самое свежее взвешивание.
  const { data: latest } = await supabase.from("weight_entries").select("kg").order("day", { ascending: false }).limit(1).maybeSingle();
  if (latest) await supabase.from("profiles").update({ weight_kg: latest.kg, updated_at: new Date().toISOString() }).eq("id", auth.user.id);

  revalidatePath("/", "layout");
  return { ok: true };
}

// Цель: вес и, по желанию, срок. Со сроком запоминаем точку старта — от неё строится график.
export async function saveTarget(_prev: BodyState, formData: FormData): Promise<BodyState> {
  const kg = num(formData.get("target"));
  if (kg != null && (Number.isNaN(kg) || kg < 30 || kg > 300)) return { error: "Цель — от 30 до 300 кг" };
  const dateInput = String(formData.get("target_date") ?? "").trim();
  if (dateInput && !isDay(dateInput)) return { error: "Проверьте дату" };
  const supabase = await createClient();
  const { profile } = await getProfile();
  if (!profile) return { error: "Войдите заново" };

  let goal: { target_date: string | null; goal_start_day: string | null; goal_start_kg: number | null } = { target_date: null, goal_start_day: null, goal_start_kg: null };
  if (kg != null && dateInput) {
    const now = today();
    const same = profile.target_date === dateInput && Number(profile.target_weight_kg) === kg && profile.goal_start_day && profile.goal_start_kg != null;
    if (same) goal = { target_date: dateInput, goal_start_day: profile.goal_start_day, goal_start_kg: Number(profile.goal_start_kg) };
    else {
      const { data } = await supabase.from("weight_entries").select("day,kg").gte("day", shiftDay(now, -60)).order("day");
      const points = (data ?? []).map((w) => ({ day: w.day as string, kg: Number(w.kg) }));
      if (!points.length) return { error: "Сначала запишите вес — от него строится график" };
      const start = Math.round(trend(points)[points.length - 1] * 10) / 10;
      const height = Number(profile.height_cm ?? 0) / 100;
      if (Math.abs(kg - start) < 0.5) return { error: `Вы уже почти у цели: сейчас около ${String(start).replace(".", ",")} кг. Срок не нужен` };
      if (height > 0 && kg < start && kg / height ** 2 < 18.5) return { error: `Для вашего роста это ниже здорового веса. Цель со сроком — от ${Math.ceil(18.5 * height ** 2)} кг` };
      const earliest = earliestDay(start, kg, now);
      if (dateInput < earliest) return { error: `Слишком быстро. При безопасном темпе до ${kg < start ? "1 %" : "0,5 %"} веса в неделю реальный срок — не раньше ${earliest.split("-").reverse().join(".")}` };
      if (dateInput > shiftDay(now, 730)) return { error: "Срок — не дальше двух лет" };
      goal = { target_date: dateInput, goal_start_day: now, goal_start_kg: start };
    }
  }
  const { error } = await supabase.from("profiles").update({ target_weight_kg: kg, ...goal }).eq("id", profile.id);
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз" };
  revalidatePath("/body");
  return { ok: true };
}

export async function deleteWeight(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("weight_entries").delete().eq("id", Number(formData.get("id")));
  revalidatePath("/", "layout");
}

const FIELDS = ["neck_cm", "chest_cm", "waist_cm", "hips_cm", "thigh_cm", "biceps_cm", "body_fat_pct"] as const;

export async function saveMeasurements(_prev: BodyState, formData: FormData): Promise<BodyState> {
  const day = dayOf(formData);
  if (!day) return { error: "Укажите дату не позже сегодняшней" };
  const row: Record<string, number | null> = {};
  for (const f of FIELDS) {
    const v = num(formData.get(f));
    const [min, max] = f === "body_fat_pct" ? [2, 70] : [10, 250];
    if (v != null && (Number.isNaN(v) || v < min || v > max))
      return { error: f === "body_fat_pct" ? "Процент жира — от 2 до 70" : "Обхваты — от 10 до 250 см" };
    row[f] = v;
  }
  if (Object.values(row).every((v) => v == null)) return { error: "Заполните хотя бы одно поле" };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Войдите заново" };
  // Процент жира не введён — оцениваем по обхватам. Шею и бёдра, если их нет в этой записи,
  // берём из последнего прошлого замера: они меняются медленно.
  let estimated = false;
  if (row.body_fat_pct == null && row.waist_cm != null) {
    const [{ data: profile }, { data: past }] = await Promise.all([
      supabase.from("profiles").select("sex,height_cm").eq("id", auth.user.id).maybeSingle(),
      supabase.from("measurements").select("neck_cm,hips_cm").lte("day", day).order("day", { ascending: false }).limit(20),
    ]);
    const lastOf = (k: "neck_cm" | "hips_cm") => row[k] ?? (past ?? []).map((m) => m[k]).find((v) => v != null) ?? null;
    const neck = lastOf("neck_cm"), hips = lastOf("hips_cm");
    if (profile?.sex && profile.height_cm && neck != null) {
      const pct = estimateBodyFat({ sex: profile.sex, heightCm: Number(profile.height_cm), neckCm: Number(neck), waistCm: row.waist_cm, hipsCm: hips != null ? Number(hips) : null });
      if (pct != null) { row.body_fat_pct = pct; estimated = true; }
    }
  }

  const { error } = await supabase.from("measurements").upsert({ user_id: auth.user.id, day, ...row, body_fat_estimated: estimated }, { onConflict: "user_id,day" });
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз" };
  revalidatePath("/body");
  return { ok: true };
}

export async function uploadPhoto(dataUrl: string, dayInput: string): Promise<BodyState> {
  const day = isDay(dayInput) && dayInput <= today() ? dayInput : today();
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || m[1].length > 2_600_000) return { error: "Фото слишком большое или не читается" };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Войдите заново" };

  const path = `${auth.user.id}/${day}-${crypto.randomUUID()}.jpg`;
  const { error: upErr } = await supabase.storage.from("progress").upload(path, Buffer.from(m[1], "base64"), { contentType: "image/jpeg" });
  if (upErr) return { error: "Не удалось загрузить фото. Попробуйте ещё раз" };
  const { error } = await supabase.from("progress_photos").insert({ day, path });
  if (error) {
    await supabase.storage.from("progress").remove([path]);
    return { error: "Не удалось сохранить фото. Попробуйте ещё раз" };
  }
  revalidatePath("/body");
  return { ok: true };
}

export async function deletePhoto(formData: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.from("progress_photos").delete().eq("id", Number(formData.get("id"))).select("path").maybeSingle();
  if (data?.path) await supabase.storage.from("progress").remove([data.path]);
  revalidatePath("/body");
}
