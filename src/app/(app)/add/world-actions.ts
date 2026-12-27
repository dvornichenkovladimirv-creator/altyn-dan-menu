"use server";

import { getProfile } from "@/lib/profile";
import { searchOff, type OffHit } from "@/lib/off";

export type WorldResult = { hits: OffHit[]; hidden: number } | { error: string };

// Поиск товара по названию в мировой базе Open Food Facts.
export async function searchWorld(query: string): Promise<WorldResult> {
  const { email, profile } = await getProfile();
  if (!email) return { error: "Войдите заново" };
  const q = String(query ?? "").trim().slice(0, 60);
  if (q.length < 2) return { error: "Введите хотя бы две буквы" };
  const hits = await searchOff(q);
  if (!hits) return { error: "Мировая база сейчас перегружена — так бывает. Нажмите ещё раз через несколько секунд." };
  const shown = profile?.halal ? hits.filter((h) => h.halal) : hits;
  return { hits: shown, hidden: hits.length - shown.length };
}
