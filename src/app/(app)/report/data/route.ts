import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { today } from "@/lib/dates";
import { fetchAll } from "@/lib/fetch-all";
import { MEALS, type Meal } from "@/lib/meals";
import { buildXlsx, type Cell, type Sheet } from "@/lib/xlsx";
import { MEASURES } from "../../body/measures";

type Row = Record<string, unknown>;
const num = (v: unknown): number | null => (v == null ? null : Number(v));
const text = (v: unknown): string | null => (v == null ? null : String(v));
const mealName = (v: unknown) => MEALS[v as Meal] ?? text(v);

// Все личные записи одной книгой Excel. Служебные ключи (часы, уведомления) в файл не попадают.
export async function GET() {
  const { email, profile } = await getProfile();
  if (!profile) return new Response("Войдите заново", { status: 401 });
  const db = await createClient();
  const all = (table: string, columns: string, ...order: string[]) => fetchAll<Row>((a, b) => {
    let q = db.from(table).select(columns);
    for (const o of order) q = q.order(o);
    return q.range(a, b);
  });
  const own = (table: string, columns: string) => fetchAll<Row>((a, b) => db.from(table).select(columns).not("owner_id", "is", null).order("id").range(a, b));

  const [diary, weights, measures, sleep, water, steps, workouts, labs, marks, supps, dishes, foods] = await Promise.all([
    all("diary_entries", "day,meal,title,grams,servings,kcal,protein,fat,carbs,fiber,sugar,salt", "day", "id"),
    all("weight_entries", "day,kg", "day", "id"),
    all("measurements", `day,body_fat_estimated,${MEASURES.map((m) => m[0]).join(",")}`, "day", "id"),
    all("sleep_entries", "day,bed_time,wake_time,minutes,quality,source", "day"),
    all("water_days", "day,ml", "day"),
    all("step_records", "day,steps", "start_time"),
    all("workouts", "id,day,title,note,workout_exercises(position,exercises(name),workout_sets(position,weight_kg,reps,minutes,distance_km))", "day", "id"),
    all("lab_results", "name,value,value_text,unit,ref_low,ref_high,ref_text,lab_reports!inner(day,lab_name)", "id"),
    all("habit_marks", "day,habits(title,kind)", "day", "habit_id"),
    all("supplement_marks", "day,supplements(title,dose)", "day", "supplement_id"),
    own("recipes", "title,meal,servings,recipe_ingredients(grams,position,foods(name))"),
    own("foods", "name,kcal,protein,fat,carbs,fiber,sugar,salt,source_ref"),
  ]);

  const byPosition = (list: unknown) => [...((list ?? []) as Row[])].sort((a, b) => Number(a.position) - Number(b.position));
  const daySteps = new Map<string, number>();
  for (const s of steps) daySteps.set(String(s.day), (daySteps.get(String(s.day)) ?? 0) + Number(s.steps));
  const LABELS: Record<string, string> = {
    name: "Имя", sex: "Пол", birth_date: "Дата рождения", height_cm: "Рост, см", weight_kg: "Вес, кг", activity: "Активность", goal: "Цель", halal: "Халяль",
    kcal_override: "Своя норма, ккал", protein_override: "Свои белки, г", fat_override: "Свои жиры, г", carbs_override: "Свои углеводы, г",
    target_weight_kg: "Целевой вес, кг", target_date: "Срок цели", goal_start_day: "Старт цели", goal_start_kg: "Вес на старте, кг",
  };
  const WORDS: Record<string, string> = { male: "мужской", female: "женский", lose: "снижение веса", maintain: "поддержание", gain: "набор", sedentary: "сидячая", light: "лёгкая", moderate: "средняя", high: "высокая", very_high: "очень высокая" };
  const profileRows = Object.entries(LABELS).map(([k, label]): Cell[] => {
    const v = (profile as unknown as Row)[k];
    return [label, typeof v === "string" ? WORDS[v] ?? v : typeof v === "number" || typeof v === "boolean" ? v : null];
  });

  const sheets: Sheet[] = [
    { name: "Профиль", head: ["Поле", "Значение"], rows: [["Почта", email], ["Дата выгрузки", today()], ...profileRows] },
    { name: "Дневник питания", head: ["Дата", "Приём пищи", "Что", "Граммы", "Порции", "Ккал", "Белки", "Жиры", "Углеводы", "Клетчатка", "Сахар", "Соль"], rows: diary.map((e) => [text(e.day), mealName(e.meal), text(e.title), num(e.grams), num(e.servings), num(e.kcal), num(e.protein), num(e.fat), num(e.carbs), num(e.fiber), num(e.sugar), num(e.salt)]) },
    { name: "Вес", head: ["Дата", "Кг"], rows: weights.map((w) => [text(w.day), num(w.kg)]) },
    { name: "Замеры", head: ["Дата", ...MEASURES.map(([, label, unit]) => `${label}, ${unit}`), "Жир рассчитан"], rows: measures.map((m) => [text(m.day), ...MEASURES.map(([k]) => num(m[k])), m.body_fat_pct != null && Boolean(m.body_fat_estimated)]) },
    { name: "Сон", head: ["Дата", "Отбой", "Подъём", "Минут", "Качество (1–5)", "Источник"], rows: sleep.map((s) => [text(s.day), text(s.bed_time)?.slice(0, 5), text(s.wake_time)?.slice(0, 5), num(s.minutes), num(s.quality), s.source === "watch" ? "часы" : "вручную"]) },
    { name: "Вода", head: ["Дата", "Мл"], rows: water.map((w) => [text(w.day), num(w.ml)]) },
    { name: "Шаги", head: ["Дата", "Шаги"], rows: [...daySteps] },
    {
      name: "Тренировки", head: ["Дата", "Тренировка", "Заметка", "Упражнение", "Подход", "Вес, кг", "Повторы", "Минуты", "Км"],
      rows: workouts.flatMap((w): Cell[][] => {
        const start: Cell[] = [text(w.day), text(w.title), text(w.note)];
        const items = byPosition(w.workout_exercises);
        if (!items.length) return [start];
        return items.flatMap((e): Cell[][] => {
          const name = text((e.exercises as Row | null)?.name), sets = byPosition(e.workout_sets);
          return sets.length ? sets.map((s, i) => [...start, name, i + 1, num(s.weight_kg), num(s.reps), num(s.minutes), num(s.distance_km)]) : [[...start, name]];
        });
      }),
    },
    { name: "Анализы", head: ["Дата", "Лаборатория", "Показатель", "Значение", "Единица", "Референс от", "Референс до", "Референс текстом"], rows: labs.map((r): Cell[] => { const rep = r.lab_reports as Row; return [text(rep.day), text(rep.lab_name), text(r.name), num(r.value) ?? text(r.value_text), text(r.unit), num(r.ref_low), num(r.ref_high), text(r.ref_text)]; }).sort((a, b) => String(a[0]).localeCompare(String(b[0]))) },
    { name: "Привычки", head: ["Дата", "Привычка"], rows: marks.map((m) => [text(m.day), text((m.habits as Row | null)?.title)]) },
    { name: "Витамины", head: ["Дата", "Что", "Доза"], rows: supps.map((m) => { const s = m.supplements as Row | null; return [text(m.day), text(s?.title), text(s?.dose)]; }) },
    { name: "Мои блюда", head: ["Блюдо", "Приём пищи", "Порций", "Продукт", "Граммы"], rows: dishes.flatMap((d) => byPosition(d.recipe_ingredients).map((i): Cell[] => [text(d.title), mealName(d.meal), num(d.servings), text((i.foods as Row | null)?.name), num(i.grams)])) },
    { name: "Мои продукты", head: ["Продукт", "Ккал на 100 г", "Белки", "Жиры", "Углеводы", "Клетчатка", "Сахар", "Соль", "Штрихкод"], rows: foods.map((f) => [text(f.name), num(f.kcal), num(f.protein), num(f.fat), num(f.carbs), num(f.fiber), num(f.sugar), num(f.salt), text(f.source_ref)]) },
  ];

  const file = buildXlsx(sheets);
  return new Response(new Uint8Array(file), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="health-data-${today()}.xlsx"`, "Cache-Control": "private, no-store" } });
}
