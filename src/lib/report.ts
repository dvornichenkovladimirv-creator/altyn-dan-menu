// Сводка для врача: расчёты без базы и без оформления. Диагнозов и трактовок здесь нет, только цифры.
import { labStatus, type LabStatus } from "./labs.ts";

export const SECTIONS = { weight: "Вес и замеры", labs: "Анализы", sleep: "Сон", food: "Питание и вода", activity: "Активность" } as const;
export type Section = keyof typeof SECTIONS;
export const PERIODS = [30, 90, 180, 365] as const;

const r1 = (n: number) => Math.round(n * 10) / 10;
export const average = (list: number[]): number | null => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

export function ageOn(birth: string, day: string): number {
  const years = Number(day.slice(0, 4)) - Number(birth.slice(0, 4));
  return day.slice(5) < birth.slice(5) ? years - 1 : years;
}

export const bmi = (kg: number, heightCm: number): number | null => (kg > 0 && heightCm > 0 ? r1(kg / (heightCm / 100) ** 2) : null);

export function weightStats(points: { day: string; kg: number }[]) {
  if (!points.length) return null;
  const first = points[0], last = points[points.length - 1], all = points.map((p) => p.kg);
  return { first, last, change: r1(last.kg - first.kg), min: Math.min(...all), max: Math.max(...all), count: points.length };
}

// Сумма по дням: калории, белки и прочее; дни без записей не считаются нулями.
export function sumByDay<T extends { day: string }>(rows: T[], keys: (keyof T)[]): number[][] {
  const days = new Map<string, number[]>();
  for (const r of rows) {
    const sum = days.get(r.day) ?? keys.map(() => 0);
    days.set(r.day, sum.map((v, i) => v + Number(r[keys[i]] ?? 0)));
  }
  return [...days.values()];
}

export type LabRow = { name: string; name_key: string; value: number | null; value_text: string | null; unit: string | null; ref_low: number | null; ref_high: number | null; ref_text: string | null; day: string };
export type LabLine = { latest: LabRow; previous: LabRow | null; status: LabStatus };

// Последнее и предыдущее значение каждого показателя; сначала те, что вне референса бланка.
export function labLines(rows: LabRow[]): LabLine[] {
  const byKey = new Map<string, LabRow[]>();
  for (const r of [...rows].sort((a, b) => b.day.localeCompare(a.day))) byKey.set(r.name_key, [...(byKey.get(r.name_key) ?? []), r]);
  const out = (s: LabStatus) => Number(s === "low" || s === "high");
  return [...byKey.values()]
    .map(([latest, previous]) => ({ latest, previous: previous ?? null, status: labStatus(latest.value, latest.ref_low, latest.ref_high) }))
    .sort((a, b) => out(b.status) - out(a.status) || a.latest.name.localeCompare(b.latest.name, "ru"));
}
