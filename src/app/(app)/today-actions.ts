"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/dates";

// Вода: прибавляет или убавляет объём за сегодня, не опускаясь ниже нуля.
export async function addWater(formData: FormData) {
  const delta = Number(formData.get("ml"));
  if (![250, 500, -250].includes(delta)) return;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const day = today();
  const { data: row } = await supabase.from("water_days").select("ml").eq("day", day).maybeSingle();
  const ml = Math.min(20000, Math.max(0, (row?.ml ?? 0) + delta));
  await supabase.from("water_days").upsert({ user_id: auth.user.id, day, ml }, { onConflict: "user_id,day" });
  revalidatePath("/");
}

// Привычка: ставит или снимает отметку за сегодня.
export async function toggleHabit(formData: FormData) {
  const habitId = Number(formData.get("id")) || 0;
  const supabase = await createClient();
  const day = today();
  const { data: mark } = await supabase.from("habit_marks").select("habit_id").eq("habit_id", habitId).eq("day", day).maybeSingle();
  if (mark) await supabase.from("habit_marks").delete().eq("habit_id", habitId).eq("day", day);
  else await supabase.from("habit_marks").insert({ habit_id: habitId, day });
  revalidatePath("/"); revalidatePath("/habits");
}

export type HabitState = { error?: string };

export async function createHabit(_prev: HabitState, formData: FormData): Promise<HabitState> {
  const title = String(formData.get("title") ?? "").trim();
  const kind = formData.get("kind") === "quit" ? "quit" : "build";
  if (title.length < 2 || title.length > 60) return { error: "Название — от 2 до 60 символов" };
  const supabase = await createClient();
  const { count } = await supabase.from("habits").select("id", { count: "exact", head: true }).eq("archived", false);
  if ((count ?? 0) >= 12) return { error: "Не больше 12 привычек одновременно — иначе за ними не уследить" };
  const { error } = await supabase.from("habits").insert({ title, kind, start_day: today() });
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз" };
  revalidatePath("/"); revalidatePath("/habits");
  return {};
}

export async function archiveHabit(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("habits").update({ archived: true }).eq("id", Number(formData.get("id")) || 0);
  revalidatePath("/"); revalidatePath("/habits");
}
