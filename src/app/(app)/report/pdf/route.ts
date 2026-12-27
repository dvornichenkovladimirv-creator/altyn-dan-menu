import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { shiftDay, today } from "@/lib/dates";
import { fetchAll } from "@/lib/fetch-all";
import { formatRef, labNumber } from "@/lib/labs";
import { formatSleep, stats } from "@/lib/sleep";
import { MEASURES } from "../../body/measures";
import { PERIODS, SECTIONS, ageOn, average, bmi, labLines, sumByDay, weightStats, type LabRow, type Section } from "@/lib/report";
import { EXTRAS, averageExtra } from "@/lib/extras";
import { ReportPdf } from "@/lib/report-pdf";

const n = (v: number, d = 0) => v.toLocaleString("ru-RU", { maximumFractionDigits: d });
const date = (day: string) => day.split("-").reverse().join(".");
const nil = (v: unknown) => (v == null ? null : Number(v));

export async function GET(request: NextRequest) {
  const { profile } = await getProfile();
  if (!profile) return new Response("Войдите заново", { status: 401 });
  const q = request.nextUrl.searchParams;
  const days = PERIODS.find((p) => p === Number(q.get("days"))) ?? 90;
  const picked = q.getAll("s").filter((s): s is Section => s in SECTIONS);
  const has = (s: Section) => !picked.length || picked.includes(s);
  const now = today(), from = shiftDay(now, -(days - 1));
  const db = await createClient();

  const range = <T,>(table: string, columns: string, orderBy = "day", on = true) => (on
    ? fetchAll<T>((a, b) => db.from(table).select(columns).gte("day", from).lte("day", now).order(orderBy).range(a, b)) : Promise.resolve([] as T[]));
  type Measure = Record<string, number | null> & { day: string; body_fat_estimated: boolean };
  type Food = { day: string; kcal: number; protein: number; fat: number; carbs: number; fiber: number | null; sugar: number | null; salt: number | null };
  const [weights, measures, labs, sleep, food, water, steps, workouts, latest] = await Promise.all([
    range<{ day: string; kg: number }>("weight_entries", "day,kg", "day", has("weight")),
    range<Measure>("measurements", `day,body_fat_estimated,${MEASURES.map((m) => m[0]).join(",")}`, "day", has("weight")),
    // Анализы сдают редко, поэтому берём последние за всё время, а не за период.
    has("labs") ? fetchAll<Omit<LabRow, "day"> & { lab_reports: { day: string } }>((a, b) => db.from("lab_results").select("name,name_key,value,value_text,unit,ref_low,ref_high,ref_text,lab_reports!inner(day)").order("id").range(a, b)) : [],
    range<{ day: string; bed_time: string; minutes: number; quality: number | null }>("sleep_entries", "day,bed_time,minutes,quality", "day", has("sleep")),
    range<Food>("diary_entries", "day,kcal,protein,fat,carbs,fiber,sugar,salt", "id", has("food")),
    range<{ day: string; ml: number }>("water_days", "day,ml", "day", has("food")),
    range<{ day: string; steps: number }>("step_records", "day,steps", "start_time", has("activity")),
    range<{ day: string; title: string }>("workouts", "day,title", "id", has("activity")),
    db.from("weight_entries").select("day,kg").order("day", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const pdf = new ReportPdf();
  pdf.title("Сводка показателей здоровья", `${profile.name ? `${profile.name} · ` : ""}период ${date(from)} – ${date(now)} · составлено ${date(now)}`);

  const kg = Number(latest.data?.kg ?? profile.weight_kg ?? 0), height = Number(profile.height_cm ?? 0), index = bmi(kg, height);
  const facts: [string, string][] = [];
  if (profile.sex) facts.push(["Пол", profile.sex === "male" ? "мужской" : "женский"]);
  if (profile.birth_date) facts.push(["Дата рождения", `${date(profile.birth_date)} (полных лет: ${ageOn(profile.birth_date, now)})`]);
  if (height) facts.push(["Рост", `${n(height, 1)} см`]);
  if (kg) facts.push(["Вес", `${n(kg, 1)} кг${latest.data ? ` на ${date(latest.data.day as string)}` : ""}`]);
  if (index) facts.push(["Индекс массы тела", n(index, 1)]);
  pdf.heading("Общие данные"); pdf.facts(facts);
  pdf.note("Кроме анализов, всё записано самим человеком дома: вес на бытовых весах, питание по дневнику, сон и шаги вручную или с часов.");

  if (has("labs")) {
    const lines = labLines(labs.map((r) => ({ ...r, value: nil(r.value), ref_low: nil(r.ref_low), ref_high: nil(r.ref_high), day: r.lab_reports.day })));
    pdf.heading("Анализы");
    if (!lines.length) pdf.note("Анализы не внесены.");
    else {
      const value = (r: LabRow) => (r.value != null ? labNumber(r.value) : r.value_text ?? "—");
      const out = lines.filter((l) => l.status === "low" || l.status === "high").length;
      pdf.note(`Последние значения за всё время. Сравнение — только с референсом на бланке лаборатории. Вне референса: ${out}, они выделены и стоят первыми.`);
      pdf.table([{ title: "Показатель", width: 0.3 }, { title: "Значение", width: 0.2 }, { title: "Референс", width: 0.18 }, { title: "Дата", width: 0.13 }, { title: "Прошлое значение", width: 0.19 }],
        lines.map(({ latest: r, previous: p, status }) => [
          r.name, `${status === "high" ? "▲ " : status === "low" ? "▼ " : ""}${value(r)}${r.unit ? ` ${r.unit}` : ""}`, formatRef(r.ref_low, r.ref_high, r.ref_text) || "—", date(r.day),
          p ? `${value(p)}${p.unit && p.unit !== r.unit ? ` ${p.unit}` : ""} (${date(p.day)})` : "—",
        ]), lines.map((l) => l.status === "low" || l.status === "high"));
    }
  }

  if (has("weight")) {
    const points = weights.map((w) => ({ day: w.day, kg: Number(w.kg) })), s = weightStats(points);
    pdf.heading("Вес и замеры");
    if (!s) pdf.note("За период нет взвешиваний.");
    else {
      pdf.facts([["Начало и конец периода", `${n(s.first.kg, 1)} → ${n(s.last.kg, 1)} кг (${s.change > 0 ? "+" : s.change < 0 ? "−" : ""}${n(Math.abs(s.change), 1)} кг)`], ["Минимум и максимум", `${n(s.min, 1)} – ${n(s.max, 1)} кг`], ["Взвешиваний", String(s.count)]]);
      if (points.length > 1) pdf.chart(points.map((p) => ({ x: Date.parse(p.day), y: p.kg })), { min: `${n(s.min, 1)} кг`, max: `${n(s.max, 1)} кг`, from: date(s.first.day), to: date(s.last.day) });
    }
    const rows = MEASURES.flatMap(([key, label, unit]) => {
      const known = measures.filter((m) => m[key] != null);
      if (!known.length) return [];
      const a = known[0], b = known[known.length - 1];
      const cell = (m: Measure) => `${n(Number(m[key]), 1)} ${unit} (${date(m.day)})`;
      return [[key === "body_fat_pct" && b.body_fat_estimated ? "Жир, оценка по обхватам" : label, known.length > 1 ? cell(a) : "—", cell(b)]];
    });
    if (rows.length) pdf.table([{ title: "Замер", width: 0.4 }, { title: "Первый за период", width: 0.3 }, { title: "Последний", width: 0.3 }], rows);
  }

  if (has("sleep")) {
    const s = stats(sleep.map((x) => ({ ...x, minutes: Number(x.minutes) })));
    pdf.heading("Сон");
    if (!s) pdf.note("За период сон не записан.");
    else pdf.facts([
      ["В среднем за ночь", formatSleep(s.avgMinutes)], ["Обычный отбой", `около ${s.avgBed}, разброс ±${s.bedSpread} мин`],
      ["Ночей по 7–9 часов", `${s.inNorm} из ${s.nights} записанных`], ...(s.avgQuality != null ? [["Самооценка качества", `${n(s.avgQuality, 1)} из 5`] as [string, string]] : []),
    ]);
  }

  // Сегодняшний день ещё не закончился: в средние по дням его не берём.
  const past = <T extends { day: string }>(list: T[]) => list.filter((x) => x.day < now);
  if (has("food")) {
    const eaten = sumByDay(past(food), ["kcal", "protein", "fat", "carbs"]), ml = average(past(water).map((w) => Number(w.ml)).filter((v) => v > 0));
    pdf.heading("Питание и вода");
    if (!eaten.length) pdf.note("За период питание не записано.");
    else {
      const [kcal, p, f, c] = [0, 1, 2, 3].map((i) => average(eaten.map((d) => d[i]))!);
      pdf.facts([["Калории в среднем за день", `${n(kcal)} ккал`], ["Белки / жиры / углеводы", `${n(p)} / ${n(f)} / ${n(c)} г`], ["Дней с записями", `${eaten.length} из ${days - 1}`]]);
      const extra = EXTRAS.flatMap(({ key, label, digits }): [string, string][] => {
        const a = averageExtra(past(food), key);
        return a ? [[`${label} в среднем за день`, `${key === "salt" ? "от " : ""}${n(a.value, digits)} г (дней с данными: ${a.days})`]] : [];
      });
      if (extra.length) { pdf.facts(extra); pdf.note("Сахар — весь, включая природный. Соль, добавленная при готовке, учтена не полностью."); }
    }
    if (ml != null) pdf.facts([["Вода в среднем за день", `${n(ml / 1000, 1)} л`]]);
    if (profile.halal) pdf.facts([["Особенности", "питание халяль"]]);
  }

  if (has("activity")) {
    const walked = average(sumByDay(past(steps), ["steps"]).map((d) => d[0]));
    pdf.heading("Активность");
    pdf.facts([["Тренировок за период", workouts.length ? `${workouts.length}, в среднем ${n((workouts.length * 7) / days, 1)} в неделю` : "не записаны"], ...(walked != null ? [["Шагов в среднем за день", n(walked)] as [string, string]] : [])]);
  }

  const file = await pdf.finish("Составлено приложением «Здоровье» по личным записям. Не является медицинским заключением.");
  return new Response(new Uint8Array(file), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="health-report-${now}.pdf"`, "Cache-Control": "private, no-store" } });
}
