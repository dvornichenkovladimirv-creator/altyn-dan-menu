// Рассылка напоминаний (вода, витамины, взвешивание, сон, тренировка, итог недели) через Web Push. Работает в Supabase Edge Functions (Deno).
// GET  — открытый ключ для подписки браузера.
// POST с заголовком x-cron-secret — плановый запуск раз в час (pg_cron).
// POST с Authorization пользователя — тестовое уведомление ему самому.
// Ключи подписи создаются при первом запуске и хранятся в таблице app_secrets.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { weeklyBody } from "./weekly.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SITE = "https://altyn-dan-menu.vercel.app";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function secret(name: string, make?: () => string): Promise<string | null> {
  const read = async () => (await db.from("app_secrets").select("value").eq("name", name).maybeSingle()).data?.value ?? null;
  let value = await read();
  if (!value && make) {
    await db.from("app_secrets").upsert({ name, value: make() }, { onConflict: "name", ignoreDuplicates: true });
    value = await read();
  }
  return value;
}

async function vapid() {
  const raw = await secret("vapid", () => JSON.stringify(webpush.generateVAPIDKeys()));
  const keys = JSON.parse(raw!) as { publicKey: string; privateKey: string };
  webpush.setVapidDetails(SITE, keys.publicKey, keys.privateKey);
  return keys;
}

type Sub = { id: number; user_id: string; endpoint: string; p256dh: string; auth: string };
type Note = { title: string; body: string; url: string; tag: string };

async function send(subs: Sub[], note: Note) {
  let sent = 0, failed = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(note), { TTL: 3600 });
      sent++;
    } catch (e) {
      failed++;
      const code = (e as { statusCode?: number }).statusCode;
      // Подписка отозвана или устарела — убираем, чтобы не слать впустую.
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
    }
  }
  return { sent, failed };
}

const litres = (ml: number) => (ml / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 2 });
const waterGoal = (kg: number | null) => Math.min(4000, Math.max(1500, Math.round(((kg ?? 70) * 30) / 250) * 250));

// Итог последних семи дней, включая сегодня. null — за неделю ничего не записано.
async function weeklyNote(user: string, day: string): Promise<Note | null> {
  const shift = (n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
  const weekStart = shift(-6);
  const [food, weights, sleep, workouts] = await Promise.all([
    db.from("diary_entries").select("day,kcal").eq("user_id", user).gte("day", weekStart).lte("day", day),
    db.from("weight_entries").select("day,kg").eq("user_id", user).gte("day", shift(-13)).lte("day", day),
    db.from("sleep_entries").select("minutes").eq("user_id", user).gte("day", weekStart).lte("day", day),
    db.from("workouts").select("id,workout_exercises!inner(workout_sets!inner(id))", { count: "exact", head: true }).eq("user_id", user).gte("day", weekStart).lte("day", day),
  ]);
  const kcal = new Map<string, number>();
  // Сегодня ещё не закончилось — в среднее его не берём.
  for (const e of food.data ?? []) if (e.day !== day) kcal.set(e.day, (kcal.get(e.day) ?? 0) + Number(e.kcal));
  const body = weeklyBody({
    kcalByDay: [...kcal.values()], weekStart, workouts: workouts.count ?? 0,
    weights: (weights.data ?? []).map((w) => ({ day: w.day, kg: Number(w.kg) })), sleepMinutes: (sleep.data ?? []).map((s) => Number(s.minutes)),
  });
  return body ? { title: "Итог недели", body, url: "/", tag: "weekly" } : null;
}

async function runHourly() {
  await vapid();
  // Время Алматы: UTC+5 круглый год.
  const now = new Date(Date.now() + 5 * 3600_000);
  const hour = now.getUTCHours();
  const day = now.toISOString().slice(0, 10);

  const { data: subs } = await db.from("push_subscriptions").select("id,user_id,endpoint,p256dh,auth");
  const byUser = new Map<string, Sub[]>();
  for (const s of (subs ?? []) as Sub[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
  const users = [...byUser.keys()];
  if (!users.length) return { hour, users: 0, sent: 0, failed: 0 };

  const [{ data: settings }, { data: profiles }, { data: water }, { data: weights }, { data: slept }, { data: trained }, { data: supps }] = await Promise.all([
    db.from("reminders").select("*").in("user_id", users),
    db.from("profiles").select("id,weight_kg").in("id", users),
    db.from("water_days").select("user_id,ml").eq("day", day).in("user_id", users),
    db.from("weight_entries").select("user_id").eq("day", day).in("user_id", users),
    db.from("sleep_entries").select("user_id").eq("day", day).in("user_id", users),
    db.from("workouts").select("user_id,workout_exercises!inner(workout_sets!inner(id))").eq("day", day).in("user_id", users),
    db.from("supplements").select("user_id,title,slot,supplement_marks(day)").eq("archived", false).eq("supplement_marks.day", day).in("user_id", users).order("id"),
  ]);

  let sent = 0, failed = 0;
  for (const user of users) {
    // Без сохранённых настроек действуют значения по умолчанию.
    const s = (settings ?? []).find((r) => r.user_id === user) ?? { water_enabled: true, water_from: 9, water_to: 21, water_step: 2, weight_enabled: true, weight_hour: 8, sleep_enabled: true, sleep_hour: 22, workout_enabled: true, workout_hour: 18, weekly_enabled: true, weekly_hour: 19, supp_enabled: true, supp_morning: 9, supp_day: 13, supp_evening: 21 };
    const notes: Note[] = [];

    if (s.water_enabled && hour >= s.water_from && hour <= s.water_to && (hour - s.water_from) % s.water_step === 0) {
      const goal = waterGoal((profiles ?? []).find((p) => p.id === user)?.weight_kg ?? null);
      const drunk = (water ?? []).find((w) => w.user_id === user)?.ml ?? 0;
      if (drunk < goal) notes.push({ title: "Выпейте воды", body: `Сегодня ${litres(drunk)} из ${litres(goal)} л`, url: "/", tag: "water" });
    }
    // Витамины: в час приёма перечисляем то, что ещё не отмечено.
    if (s.supp_enabled) {
      const due = (supps ?? []).filter((x) => x.user_id === user && !x.supplement_marks.length && hour === s[`supp_${x.slot}`]).map((x) => x.title);
      if (due.length) notes.push({ title: "Примите витамины", body: `${due.join(", ")} — и стакан воды`, url: "/", tag: "supplements" });
    }
    if (s.weight_enabled && hour === s.weight_hour && !(weights ?? []).some((w) => w.user_id === user)) {
      notes.push({ title: "Взвесьтесь", body: "Запишите вес — график покажет тренд", url: "/body", tag: "weight" });
    }
    if (s.sleep_enabled && hour === s.sleep_hour) {
      notes.push({ title: "Пора готовиться ко сну", body: "Отложите телефон — завтра запишете, как спалось", url: "/sleep", tag: "sleep" });
    }
    // Утром, в час взвешивания, напоминаем записать прошедшую ночь.
    if (s.sleep_enabled && hour === s.weight_hour && !(slept ?? []).some((w) => w.user_id === user)) {
      notes.push({ title: "Как спалось?", body: "Запишите сон этой ночью — два касания", url: "/", tag: "sleep-log" });
    }
    // Ежедневная тренировка: напоминаем, только если за сегодня нет ни одного подхода.
    if (s.workout_enabled && hour === s.workout_hour && !(trained ?? []).some((w) => w.user_id === user)) {
      notes.push({ title: "Тренировка ждёт", body: "Сегодня её ещё не было — начать можно в одно касание", url: "/workouts", tag: "workout" });
    }
    if (s.weekly_enabled && now.getUTCDay() === 0 && hour === s.weekly_hour) {
      const note = await weeklyNote(user, day);
      if (note) notes.push(note);
    }
    for (const note of notes) {
      const r = await send(byUser.get(user)!, note);
      sent += r.sent; failed += r.failed;
    }
  }
  return { hour, users: users.length, sent, failed };
}

Deno.serve(async (req: Request) => {
  try {
    if (req.method === "GET") return json({ publicKey: (await vapid()).publicKey });
    if (req.method !== "POST") return json({ error: "method" }, 405);

    const cron = req.headers.get("x-cron-secret");
    if (cron) {
      if (cron !== (await secret("cron"))) return json({ error: "forbidden" }, 403);
      // Просмотр текста итога для одного пользователя, без отправки.
      const preview = new URL(req.url).searchParams.get("weekly_for");
      if (preview) return json(await weeklyNote(preview, new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10)));
      return json(await runHourly());
    }

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
    const { data } = await db.auth.getUser(token);
    if (!data.user) return json({ error: "unauthorized" }, 401);
    await vapid();
    const { data: subs } = await db.from("push_subscriptions").select("id,user_id,endpoint,p256dh,auth").eq("user_id", data.user.id);
    return json(await send((subs ?? []) as Sub[], { title: "Уведомления работают", body: "Так будут приходить напоминания о воде и взвешивании", url: "/profile", tag: "test" }));
  } catch (e) {
    console.error(e);
    return json({ error: "internal" }, 500);
  }
});
