"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isLabMedia, recognizeLab, type LabRecognition } from "@/lib/lab-vision";
import { parseLabNumber } from "@/lib/labs";
import { isDay, today } from "@/lib/dates";

const MAX_BASE64 = 3_900_000; // ~2,9 МБ файла: предел размера запроса к серверу

export async function recognizeReport(dataUrl: string): Promise<LabRecognition> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { status: "failed" };
  const m = /^data:([a-z/]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || !isLabMedia(m[1]) || m[2].length > MAX_BASE64) return { status: "failed" };
  return recognizeLab(m[2], m[1]);
}

const Rows = z.array(z.object({
  name: z.string().trim().min(1).max(120),
  value: z.string().trim().min(1).max(120),
  unit: z.string().trim().max(40),
  ref_low: z.string().trim().max(20),
  ref_high: z.string().trim().max(20),
  ref_text: z.string().trim().max(120),
})).min(1).max(80);

export async function saveReport(input: { day: string; lab_name: string; note: string; rows: unknown }): Promise<{ error: string }> {
  if (!isDay(input.day) || input.day > today()) return { error: "Укажите дату анализа не позже сегодняшней" };
  const parsed = Rows.safeParse(input.rows);
  if (!parsed.success) return { error: "У каждого показателя должны быть название и результат" };
  for (const r of parsed.data) {
    for (const [label, v] of [["нижняя граница", r.ref_low], ["верхняя граница", r.ref_high]] as const)
      if (v && parseLabNumber(v) == null) return { error: `«${r.name}»: ${label} должна быть числом` };
  }

  const supabase = await createClient();
  const { data: report, error } = await supabase.from("lab_reports")
    .insert({ day: input.day, lab_name: input.lab_name.trim().slice(0, 120) || null, note: input.note.trim().slice(0, 500) || null })
    .select("id").single();
  if (error || !report) return { error: "Не удалось сохранить. Попробуйте ещё раз" };

  const { error: rowsError } = await supabase.from("lab_results").insert(parsed.data.map((r, i) => {
    const value = parseLabNumber(r.value);
    return {
      report_id: report.id, position: i + 1, name: r.name, value, value_text: value == null ? r.value : null,
      unit: r.unit || null, ref_low: parseLabNumber(r.ref_low), ref_high: parseLabNumber(r.ref_high), ref_text: r.ref_text || null,
    };
  }));
  if (rowsError) {
    await supabase.from("lab_reports").delete().eq("id", report.id);
    return { error: "Не удалось сохранить показатели. Попробуйте ещё раз" };
  }
  revalidatePath("/labs");
  redirect(`/labs/${report.id}`);
}

export async function deleteReport(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("lab_reports").delete().eq("id", Number(formData.get("id")) || 0);
  revalidatePath("/labs");
  redirect("/labs");
}
