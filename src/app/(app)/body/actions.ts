"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isDay, today } from "@/lib/dates";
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

export async function saveTarget(_prev: BodyState, formData: FormData): Promise<BodyState> {
  const kg = num(formData.get("target"));
  if (kg != null && (Number.isNaN(kg) || kg < 30 || kg > 300)) return { error: "Цель — от 30 до 300 кг" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Войдите заново" };
  const { error } = await supabase.from("profiles").update({ target_weight_kg: kg }).eq("id", auth.user.id);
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
