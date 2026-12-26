// Приём данных с часов. На телефоне приложение Health Connect Webhook читает Health Connect
// (туда пишет Samsung Health) и присылает JSON сюда. Разбираем сон и шаги.
// Доступ — по личному ключу из профиля: заголовок x-api-key или параметр ?key=.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Session = { session_end_time?: unknown; duration_seconds?: unknown };
const ALMATY = 5 * 3600_000; // UTC+5 круглый год
const hhmm = (d: Date) => d.toISOString().slice(11, 16);

// Из сессий сна — по одной записи на утро пробуждения; если за день несколько (дневной сон), берём самую длинную.
function nights(list: Session[]) {
  const byDay = new Map<string, { day: string; bed_time: string; wake_time: string; minutes: number }>();
  for (const s of list) {
    const end = new Date(String(s.session_end_time ?? ""));
    const seconds = Number(s.duration_seconds);
    if (Number.isNaN(end.getTime()) || !(seconds >= 30 * 60) || seconds > 20 * 3600) continue;
    if (Math.abs(Date.now() - end.getTime()) > 400 * 86400_000) continue;
    const wake = new Date(end.getTime() + ALMATY);
    const bed = new Date(wake.getTime() - seconds * 1000);
    const night = { day: wake.toISOString().slice(0, 10), bed_time: hhmm(bed), wake_time: hhmm(wake), minutes: Math.round(seconds / 60) };
    const prev = byDay.get(night.day);
    if (!prev || night.minutes > prev.minutes) byDay.set(night.day, night);
  }
  return [...byDay.values()];
}

type StepRow = { count?: unknown; start_time?: unknown; end_time?: unknown };

// Интервалы шагов: день считаем по Алматы от начала интервала. Ключ — начало интервала,
// поэтому повторная передача обновляет запись, а не удваивает шаги.
function stepRows(list: StepRow[], userId: string) {
  const rows = new Map<string, { user_id: string; start_time: string; end_time: string; day: string; steps: number }>();
  for (const s of list) {
    const start = new Date(String(s.start_time ?? "")), end = new Date(String(s.end_time ?? ""));
    const steps = Math.round(Number(s.count));
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || !(steps >= 0) || steps > 200000) continue;
    if (end.getTime() < start.getTime() || end.getTime() - start.getTime() > 26 * 3600_000) continue;
    if (Math.abs(Date.now() - start.getTime()) > 400 * 86400_000) continue;
    rows.set(start.toISOString(), {
      user_id: userId, start_time: start.toISOString(), end_time: end.toISOString(),
      day: new Date(start.getTime() + ALMATY).toISOString().slice(0, 10), steps,
    });
  }
  return [...rows.values()];
}

Deno.serve(async (req: Request) => {
  try {
    const key = req.headers.get("x-api-key") ?? new URL(req.url).searchParams.get("key") ?? "";
    if (key.length < 32) return json({ error: "unauthorized" }, 401);
    const { data: owner } = await db.from("import_keys").select("user_id").eq("key", key).maybeSingle();
    if (!owner) return json({ error: "unauthorized" }, 401);
    if (req.method === "GET") return json({ ok: true });
    if (req.method !== "POST") return json({ error: "method" }, 405);

    const body = await req.json().catch(() => null) as { sleep?: unknown; steps?: unknown } | null;
    const list = Array.isArray(body?.sleep) ? (body!.sleep as Session[]).slice(0, 200) : [];
    const rows = nights(list);

    let saved = 0;
    for (const n of rows) {
      // Оценку «как спалось», поставленную вручную, не трогаем: время берём с часов, оценку — от человека.
      const { data: existing } = await db.from("sleep_entries").select("day").eq("user_id", owner.user_id).eq("day", n.day).maybeSingle();
      const { error } = existing
        ? await db.from("sleep_entries").update({ bed_time: n.bed_time, wake_time: n.wake_time, minutes: n.minutes, source: "watch" }).eq("user_id", owner.user_id).eq("day", n.day)
        : await db.from("sleep_entries").insert({ user_id: owner.user_id, ...n, source: "watch" });
      if (!error) saved++;
    }
    // Часы записали ночь — отметка «Ложусь» больше не нужна.
    if (saved) await db.from("sleep_pending").delete().eq("user_id", owner.user_id);

    const stepList = Array.isArray(body?.steps) ? (body!.steps as StepRow[]).slice(0, 2000) : [];
    const steps = stepRows(stepList, owner.user_id);
    let stepsSaved = 0;
    if (steps.length) {
      const { error } = await db.from("step_records").upsert(steps, { onConflict: "user_id,start_time" });
      if (!error) stepsSaved = steps.length;
    }

    const parts = [
      list.length ? `сон: получено ${list.length}, записано ночей ${saved}` : "",
      stepList.length ? `шаги: записано интервалов ${stepsSaved}` : "",
    ].filter(Boolean);
    const result = parts.length ? parts.join("; ") : "данные получены, сна и шагов в них нет";
    await db.from("import_keys").update({ last_used_at: new Date().toISOString(), last_result: result }).eq("user_id", owner.user_id);
    return json({ ok: true, sleep_received: list.length, nights_saved: saved, steps_saved: stepsSaved });
  } catch (e) {
    console.error(e);
    return json({ error: "internal" }, 500);
  }
});
