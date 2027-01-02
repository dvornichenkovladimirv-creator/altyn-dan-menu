"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isDay, today } from "@/lib/dates";
import { DAILY_SLUG, findProgram } from "@/lib/programs";

export type WorkoutState = { error?: string };

const id = (v: FormDataEntryValue | null) => Number(v) || 0;

export async function createWorkout(formData: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.from("workouts")
    .insert({ day: today(), title: String(formData.get("title") ?? "").trim().slice(0, 80) || "Тренировка" }).select("id").single();
  if (data) { revalidatePath("/workouts"); redirect(`/workouts/${data.id}`); }
}

// Новая тренировка на сегодня с теми же упражнениями; подходы не копируются — их видно как «прошлый раз».
export async function repeatWorkout(formData: FormData) {
  const supabase = await createClient();
  const { data: src } = await supabase.from("workouts").select("title,workout_exercises(exercise_id,position)").eq("id", id(formData.get("id"))).maybeSingle();
  if (!src) return;
  const { data: created } = await supabase.from("workouts").insert({ day: today(), title: src.title }).select("id").single();
  if (!created) return;
  const items = (src.workout_exercises as { exercise_id: number; position: number }[])
    .map((e) => ({ workout_id: created.id, exercise_id: e.exercise_id, position: e.position }));
  if (items.length) await supabase.from("workout_exercises").insert(items);
  revalidatePath("/workouts");
  redirect(`/workouts/${created.id}`);
}

export async function updateWorkout(_prev: WorkoutState, formData: FormData): Promise<WorkoutState> {
  const title = String(formData.get("title") ?? "").trim();
  const day = formData.get("day");
  const note = String(formData.get("note") ?? "").trim();
  if (!title || title.length > 80) return { error: "Название — от 1 до 80 символов" };
  if (!isDay(day) || day > today()) return { error: "Укажите дату не позже сегодняшней" };
  if (note.length > 500) return { error: "Заметка — не длиннее 500 символов" };
  const supabase = await createClient();
  const wid = id(formData.get("id"));
  const { error } = await supabase.from("workouts").update({ title, day, note: note || null }).eq("id", wid);
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз" };
  revalidatePath(`/workouts/${wid}`); revalidatePath("/workouts");
  return {};
}

export async function deleteWorkout(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("workouts").delete().eq("id", id(formData.get("id")));
  revalidatePath("/workouts");
  redirect("/workouts");
}

async function appendExercise(workoutId: number, exerciseId: number) {
  const supabase = await createClient();
  const { data: last } = await supabase.from("workout_exercises").select("position").eq("workout_id", workoutId)
    .order("position", { ascending: false }).limit(1).maybeSingle();
  await supabase.from("workout_exercises").insert({ workout_id: workoutId, exercise_id: exerciseId, position: (last?.position ?? 0) + 1 });
  revalidatePath(`/workouts/${workoutId}`);
}

export async function addExercise(formData: FormData) {
  await appendExercise(id(formData.get("workout_id")), id(formData.get("exercise_id")));
}

export async function createExercise(_prev: WorkoutState, formData: FormData): Promise<WorkoutState> {
  const name = String(formData.get("name") ?? "").trim();
  const muscle = String(formData.get("muscle") ?? "").trim();
  const kind = formData.get("kind") === "cardio" ? "cardio" : "strength";
  if (name.length < 2 || name.length > 80) return { error: "Название — от 2 до 80 символов" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("exercises").insert({ name, muscle: muscle || "Другое", kind }).select("id").single();
  if (error || !data) return { error: "Не удалось сохранить. Попробуйте ещё раз" };
  await appendExercise(id(formData.get("workout_id")), data.id);
  return {};
}

export async function removeExercise(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("workout_exercises").delete().eq("id", id(formData.get("id")));
  revalidatePath(`/workouts/${id(formData.get("workout_id"))}`);
}

export async function deleteSet(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("workout_sets").delete().eq("id", id(formData.get("id")));
  revalidatePath(`/workouts/${id(formData.get("workout_id"))}`);
  revalidatePath("/workouts/daily");
}

// Создаёт сегодняшнюю тренировку из дня готовой программы: упражнения и план по каждому.
export async function startProgramDay(formData: FormData) {
  const program = findProgram(String(formData.get("slug") ?? ""));
  const day = program?.days[Number(formData.get("day")) || 0];
  if (!program || !day) return;
  if (program.slug === DAILY_SLUG) redirect("/workouts/daily"); // создастся с первым подходом
  const supabase = await createClient();
  // Повторное нажатие открывает уже начатую сегодня тренировку, а не создаёт вторую.
  const { data: started } = await supabase.from("workouts").select("id").eq("day", today()).eq("title", day.title).order("id").limit(1).maybeSingle();
  if (started) redirect(`/workouts/${started.id}`);
  const names = [...new Set(day.items.map((i) => i.exercise))];
  const { data: found } = await supabase.from("exercises").select("id,name").is("owner_id", null).in("name", names);
  const ids = new Map((found ?? []).map((e) => [e.name as string, e.id as number]));

  const { data: created } = await supabase.from("workouts")
    .insert({ day: today(), title: day.title, circuit_rounds: day.circuit?.rounds ?? null, rest_seconds: day.circuit?.rest ?? null })
    .select("id").single();
  if (!created) return;
  const rows = day.items.flatMap((item, i) => {
    const exerciseId = ids.get(item.exercise);
    return exerciseId ? [{ workout_id: created.id, exercise_id: exerciseId, position: i + 1, plan: item.plan }] : [];
  });
  if (rows.length) await supabase.from("workout_exercises").insert(rows);
  revalidatePath("/workouts");
  redirect(`/workouts/${created.id}`);
}
