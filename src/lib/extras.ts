// Клетчатка, сахар и соль. null — нет данных: такие записи не считаются нулём.
export type ExtraKey = "fiber" | "sugar" | "salt";
export type Extras = Record<ExtraKey, number | null>;
export const EXTRAS: { key: ExtraKey; label: string; digits: number }[] = [
  { key: "fiber", label: "Клетчатка", digits: 0 }, { key: "sugar", label: "Сахар", digits: 0 }, { key: "salt", label: "Соль", digits: 1 },
];
// Ориентиры ВОЗ для взрослых. У сахара ориентир есть только для добавленного, а база знает лишь общий.
export const FIBER_MIN = 25, SALT_MAX = 5;

export const extrasOf = (r: { fiber?: unknown; sugar?: unknown; salt?: unknown }): Extras => ({ fiber: val(r.fiber), sugar: val(r.sugar), salt: val(r.salt) });
const val = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export type Total = { sum: number | null; full: boolean };
// Сумма за день: sum = null, если данных нет ни у одной записи; full = false, если нет хотя бы у одной.
export function sumExtras(rows: { fiber?: unknown; sugar?: unknown; salt?: unknown }[]): Record<ExtraKey, Total> {
  const one = (key: ExtraKey): Total => {
    const known = rows.map((r) => extrasOf(r)[key]).filter((v): v is number => v != null);
    return { sum: known.length ? known.reduce((a, b) => a + b, 0) : null, full: known.length === rows.length };
  };
  return { fiber: one("fiber"), sugar: one("sugar"), salt: one("salt") };
}

// Соль всегда «от»: досолку при готовке дневник не видит.
export const showTotal = (key: ExtraKey, t: Total): string => {
  const digits = EXTRAS.find((e) => e.key === key)!.digits;
  return t.sum == null ? "нет данных" : `${t.full && key !== "salt" ? "" : "от "}${t.sum.toLocaleString("ru-RU", { maximumFractionDigits: digits })} г`;
};

// Средние за день только по дням, где показатель известен у продуктов, давших не меньше 80% калорий.
export function averageExtra(rows: { day: string; kcal: unknown; fiber?: unknown; sugar?: unknown; salt?: unknown }[], key: ExtraKey): { value: number; days: number } | null {
  const days = new Map<string, { sum: number; known: number; all: number }>();
  for (const r of rows) {
    const d = days.get(r.day) ?? { sum: 0, known: 0, all: 0 }, v = extrasOf(r)[key], kcal = Number(r.kcal);
    d.all += kcal;
    if (v != null) { d.sum += v; d.known += kcal; }
    days.set(r.day, d);
  }
  const good = [...days.values()].filter((d) => d.all > 0 && d.known >= d.all * 0.8);
  return good.length ? { value: good.reduce((a, d) => a + d.sum, 0) / good.length, days: good.length } : null;
}
