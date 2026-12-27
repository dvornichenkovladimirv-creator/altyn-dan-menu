"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isMedia, recognizeFood, type Correction, type PhotoResult } from "@/lib/vision";
import { isDay, today } from "@/lib/dates";
import { isMeal } from "@/lib/meals";

const MAX_BASE64 = 1_400_000; // ~1 МБ картинки; клиент сжимает фото до отправки

const extra = z.number().min(0).max(100).nullable();
const EXTRA = { fiber: extra, sugar: extra, salt: extra };

const Previous = z.array(z.object({
  ...EXTRA,
  name: z.string().trim().min(2).max(120), grams: z.number().gt(0).max(5000), kcal: z.number().min(0).max(950),
  protein: z.number().min(0).max(100), fat: z.number().min(0).max(100), carbs: z.number().min(0).max(100),
})).min(1).max(12);

type RawCorrection = { text: string; previous: unknown };

function parseCorrection(raw: RawCorrection): Correction | null {
  const text = String(raw.text ?? "").trim().slice(0, 300);
  const previous = Previous.safeParse(raw.previous);
  return text.length >= 2 && previous.success ? { text, previous: previous.data } : null;
}

// Еда по описанию словами: «два яйца, кофе с молоком, бутерброд с сыром».
export async function recognizeText(input: string, correction?: RawCorrection): Promise<PhotoResult> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { status: "failed" };
  const text = String(input ?? "").trim().slice(0, 1000);
  if (text.length < 2) return { status: "not_food" };
  if (!correction) return recognizeFood({ text });
  const parsed = parseCorrection(correction);
  return parsed ? recognizeFood({ text }, parsed) : { status: "failed" };
}

// correction — поправка словами к уже распознанному списку («не сметана, а майонез»).
export async function recognizePhoto(dataUrl: string, correction?: RawCorrection): Promise<PhotoResult> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { status: "failed" };

  const m = /^data:([a-z/]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || !isMedia(m[1]) || m[2].length > MAX_BASE64) return { status: "failed" };
  const photo = { base64: m[2], mediaType: m[1] };
  if (!correction) return recognizeFood({ photo });
  const parsed = parseCorrection(correction);
  return parsed ? recognizeFood({ photo }, parsed) : { status: "failed" };
}

const Saved = z.array(z.object({
  ...EXTRA,
  name: z.string().trim().min(2).max(120),
  grams: z.number().gt(0).max(5000),
  kcal: z.number().min(0).max(950),
  protein: z.number().min(0).max(100),
  fat: z.number().min(0).max(100),
  carbs: z.number().min(0).max(100),
})).min(1).max(12);

const part = (v: number | null, k: number) => (v == null ? null : Math.round(v * k * 1000) / 1000);
const r1 = (n: number) => Math.round(n * 10) / 10;

export async function savePhotoItems(input: { day: string; meal: string; items: unknown }): Promise<{ error: string }> {
  const day = isDay(input.day) ? input.day : today();
  if (!isMeal(input.meal)) return { error: "Выберите приём пищи" };
  const parsed = Saved.safeParse(input.items);
  if (!parsed.success) return { error: "Проверьте вес: от 1 до 5000 г у каждой позиции" };

  const supabase = await createClient();
  const { error } = await supabase.from("diary_entries").insert(parsed.data.map((i) => {
    const k = i.grams / 100;
    return {
      day, meal: input.meal, title: i.name, grams: i.grams,
      kcal: r1(i.kcal * k), protein: r1(i.protein * k), fat: r1(i.fat * k), carbs: r1(i.carbs * k),
      fiber: part(i.fiber, k), sugar: part(i.sugar, k), salt: part(i.salt, k),
    };
  }));
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз" };
  revalidatePath("/");
  redirect(`/?day=${day}`);
}
