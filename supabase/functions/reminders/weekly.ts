// Текст воскресного уведомления «Итог недели». Чистый расчёт без базы, проверяется тестами приложения.
export type WeekData = {
  kcalByDay: number[];     // калории по дням, где есть записи
  weights: { day: string; kg: number }[]; // за две недели
  sleepMinutes: number[];
  workouts: number;
  weekStart: string;       // первый день недели, за которую итог
};

const avg = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const num = (v: number, d = 0) => v.toLocaleString("ru-RU", { maximumFractionDigits: d });

export function weeklyBody(w: WeekData): string | null {
  const parts: string[] = [];
  // Вес сравниваем средними двух недель: один день показывает воду, а не результат.
  const now = w.weights.filter((x) => x.day >= w.weekStart).map((x) => x.kg), before = w.weights.filter((x) => x.day < w.weekStart).map((x) => x.kg);
  if (now.length && before.length) {
    const diff = Math.round((avg(now) - avg(before)) * 10) / 10;
    parts.push(diff === 0 ? "вес без изменений" : `вес ${diff < 0 ? "−" : "+"}${num(Math.abs(diff), 1)} кг`);
  }
  if (w.kcalByDay.length) parts.push(`${num(Math.round(avg(w.kcalByDay) / 10) * 10)} ккал в день${w.kcalByDay.length < 5 ? ` (дней с записями: ${w.kcalByDay.length})` : ""}`);
  if (w.sleepMinutes.length) { const m = Math.round(avg(w.sleepMinutes)); parts.push(`сон ${Math.floor(m / 60)} ч ${m % 60} мин`); }
  parts.push(`тренировок: ${w.workouts}`);
  if (parts.length === 1 && w.workouts === 0) return null; // за неделю нет ни одной записи
  const text = parts.join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
