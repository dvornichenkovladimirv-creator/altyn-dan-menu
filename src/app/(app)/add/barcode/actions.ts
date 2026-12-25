"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isBarcode, lookupBarcode } from "@/lib/off";
import { isDay, today } from "@/lib/dates";
import { isMeal } from "@/lib/meals";

export type BarcodeState = { error?: string; code?: string };

export async function findByBarcode(_prev: BarcodeState, formData: FormData): Promise<BarcodeState> {
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  const day = isDay(formData.get("day")) ? String(formData.get("day")) : today();
  const meal = isMeal(formData.get("meal")) ? String(formData.get("meal")) : "snack";
  const ctx = `day=${day}&meal=${meal}`;
  if (!isBarcode(code)) return { error: "Штрихкод — от 8 до 14 цифр", code };

  const supabase = await createClient();
  // Сначала ищем среди уже сохранённых: и найденных раньше, и внесённых вручную.
  const { data: known } = await supabase.from("foods").select("id").eq("source_ref", code)
    .in("source", ["off", "user"]).not("owner_id", "is", null).limit(1).maybeSingle();
  if (known) redirect(`/add/food/${known.id}?${ctx}`);

  const result = await lookupBarcode(code);
  if (result.status === "error") return { error: "Не удалось связаться с базой товаров. Попробуйте ещё раз", code };
  if (result.status !== "found") {
    const name = result.status === "incomplete" ? `&name=${encodeURIComponent(result.name)}` : "";
    redirect(`/add/new?${ctx}&barcode=${code}${name}&why=${result.status}`);
  }

  const { data, error } = await supabase.from("foods")
    .insert({ ...result.product, category: "Товары по штрихкоду", source: "off", source_ref: code }).select("id").single();
  if (error || !data) return { error: "Не удалось сохранить товар. Попробуйте ещё раз", code };
  redirect(`/add/food/${data.id}?${ctx}`);
}
