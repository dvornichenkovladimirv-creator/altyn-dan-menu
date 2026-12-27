// Сон и еда: сравниваем калории в дни после короткой ночи (меньше 7 часов) и после нормальной.
// Вывод даём, только когда есть хотя бы по два дня каждого вида — иначе это случайность.
import { SLEEP_MIN } from "./sleep.ts";

export type DayPair = { minutes: number; kcal: number };

export function sleepFoodNote(days: DayPair[]): string | null {
  const fed = days.filter((d) => d.kcal > 0);
  const short = fed.filter((d) => d.minutes < SLEEP_MIN), fine = fed.filter((d) => d.minutes >= SLEEP_MIN);
  if (short.length < 2 || fine.length < 2) return null;
  const avg = (list: DayPair[]) => list.reduce((a, d) => a + d.kcal, 0) / list.length;
  const diff = Math.round(avg(short) - avg(fine));
  if (Math.abs(diff) < 100) return "После коротких ночей вы едите примерно столько же, сколько после нормальных.";
  return diff > 0
    ? `После коротких ночей вы съедаете в среднем на ${diff} ккал больше, чем после нормальных.`
    : `После коротких ночей вы съедаете в среднем на ${-diff} ккал меньше, чем после нормальных.`;
}
