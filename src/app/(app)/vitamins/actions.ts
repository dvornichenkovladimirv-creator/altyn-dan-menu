"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/dates";
import { isSlot } from "@/lib/supplements";
import { recognizeJar, type JarResult } from "@/lib/jar-vision";

const refresh = () => { revalidatePath("/"); revalidatePath("/vitamins"); };

// Ставит или снимает отметку о приёме за сегодня.
export async function toggleSupplement(formData: FormData) {
  const id = Number(formData.get("id")) || 0, day = today();
  const db = await createClient();
  const { data: gone } = await db.from("supplement_marks").delete().eq("supplement_id", id).eq("day", day).select("day");
  if (!gone?.length) await db.from("supplement_marks").insert({ supplement_id: id, day });
  refresh();
}

// «Принял всё»: отмечает весь приём и записывает стакан воды, которым запили.
export async function takeSlot(formData: FormData) {
  const slot = formData.get("slot");
  if (!isSlot(slot)) return;
  const db = await createClient(), day = today();
  const { data: list } = await db.from("supplements").select("id").eq("slot", slot).eq("archived", false);
  if (!list?.length) return;
  const { data: added } = await db.from("supplement_marks").upsert(list.map((s) => ({ supplement_id: s.id, day })), { onConflict: "supplement_id,day", ignoreDuplicates: true }).select("day");
  // Повторное нажатие второй стакан не добавляет.
  if (added?.length) await db.rpc("apply_op", { op: crypto.randomUUID(), kind: "water", p: { day, ml: 250 } });
  refresh();
}

// Фото банки: возвращает название и дозу для формы. Само фото не хранится.
export async function readJar(dataUrl: string): Promise<JarResult> {
  const db = await createClient();
  const { data } = await db.auth.getUser();
  const m = /^data:([a-z/]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!data.user || !m || m[2].length > 3_900_000) return { status: "failed" };
  return recognizeJar(m[2], m[1]);
}

export type SupplementState = { error?: string };

export async function createSupplement(_prev: SupplementState, formData: FormData): Promise<SupplementState> {
  const title = String(formData.get("title") ?? "").trim(), dose = String(formData.get("dose") ?? "").trim(), slot = formData.get("slot");
  if (title.length < 2 || title.length > 60) return { error: "Название — от 2 до 60 символов" };
  if (dose.length > 60) return { error: "Доза — до 60 символов" };
  if (!isSlot(slot)) return { error: "Выберите время приёма" };
  const db = await createClient();
  const { count } = await db.from("supplements").select("id", { count: "exact", head: true }).eq("archived", false);
  if ((count ?? 0) >= 20) return { error: "В списке уже 20 позиций. Уберите то, что больше не принимаете" };
  const { error } = await db.from("supplements").insert({ title, dose: dose || null, slot, start_day: today() });
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз" };
  refresh();
  return {};
}

// Убирает из списка, история отметок остаётся.
export async function archiveSupplement(formData: FormData) {
  const db = await createClient();
  await db.from("supplements").update({ archived: true }).eq("id", Number(formData.get("id")) || 0);
  refresh();
}
