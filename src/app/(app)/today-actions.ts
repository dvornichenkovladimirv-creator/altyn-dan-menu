"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isDay, today } from "@/lib/dates";
import { duration, fromPending, hhmm, isTime } from "@/lib/sleep";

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

// Сон за прошедшую ночь: запись на сегодняшнее утро. Повторное сохранение заменяет запись.
export async function saveSleep(formData: FormData) {
  const bed = formData.get("bed_time"), wake = formData.get("wake_time");
  if (!isTime(bed) || !isTime(wake)) return;
  const minutes = duration(bed, wake);
  if (minutes < 30 || minutes > 1200) return;
  const q = Number(formData.get("quality"));
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const dayInput = formData.get("day");
  const day = isDay(dayInput) && dayInput <= today() ? dayInput : today();
  await supabase.from("sleep_entries").upsert(
    { user_id: auth.user.id, day, bed_time: hhmm(bed), wake_time: hhmm(wake), minutes, quality: q >= 1 && q <= 5 ? q : null },
    { onConflict: "user_id,day" },
  );
  revalidatePath("/");
  revalidatePath("/sleep");
}

export async function deleteSleep(formData: FormData) {
  const day = formData.get("day");
  if (!isDay(day)) return;
  const supabase = await createClient();
  await supabase.from("sleep_entries").delete().eq("day", day);
  revalidatePath("/");
  revalidatePath("/sleep");
}

// «Ложусь»: запоминаем момент. Повторное нажатие обновляет время.
export async function goToBed() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await supabase.from("sleep_pending").upsert({ user_id: auth.user.id, started_at: new Date().toISOString() }, { onConflict: "user_id" });
  revalidatePath("/");
}

// «Проснулся»: из отметки «Ложусь» и текущего времени получается запись сна за сегодняшнее утро.
export async function wakeUp() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const { data: pending } = await supabase.from("sleep_pending").select("started_at").maybeSingle();
  if (!pending) return;
  const night = fromPending(new Date(pending.started_at as string), new Date());
  if (night) {
    const { data: existing } = await supabase.from("sleep_entries").select("quality").eq("day", night.day).maybeSingle();
    await supabase.from("sleep_entries").upsert({ user_id: auth.user.id, ...night, quality: existing?.quality ?? null, source: "manual" }, { onConflict: "user_id,day" });
  }
  await supabase.from("sleep_pending").delete().eq("user_id", auth.user.id);
  revalidatePath("/");
  revalidatePath("/sleep");
}

export async function cancelBed() {
  const supabase = await createClient();
  await supabase.from("sleep_pending").delete().neq("started_at", "1970-01-01");
  revalidatePath("/");
}
