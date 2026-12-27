// Своё блюдо: состав в граммах, итог на порцию. Общие расчёты для конструктора и сохранения.

import { extrasOf, type Extras } from "./extras.ts";

export type DishRow = { food_id: number | null; name: string; grams: number; kcal: number; protein: number; fat: number; carbs: number } & Partial<Extras>; // всё на 100 г
export const MAX_ROWS = 30;

const r1 = (n: number) => Math.round(n * 10) / 10;
const cap = (n: number, max: number) => Math.min(max, Math.max(0, r1(n)));

// Запись дневника без ссылки на продукт (из фото или описания) → продукт с БЖУ на 100 г.
export function per100(e: { title: string; grams: number; kcal: number; protein: number; fat: number; carbs: number } & Partial<Extras>): DishRow | null {
  if (!(e.grams > 0)) return null;
  const k = 100 / e.grams, x = extrasOf(e);
  const part = (v: number | null) => (v == null ? null : Math.min(100, Math.round(v * k * 100) / 100));
  return { food_id: null, name: e.title, grams: r1(e.grams), kcal: cap(e.kcal * k, 950), protein: cap(e.protein * k, 100), fat: cap(e.fat * k, 100), carbs: cap(e.carbs * k, 100), fiber: part(x.fiber), sugar: part(x.sugar), salt: part(x.salt) };
}

// Один продукт в составе — одна строка: одинаковые складываются по весу.
export function mergeRows(rows: DishRow[]): DishRow[] {
  const out: DishRow[] = [];
  for (const r of rows) {
    const same = out.find((o) => (r.food_id != null ? o.food_id === r.food_id : o.food_id == null && o.name.toLowerCase() === r.name.toLowerCase() && o.kcal === r.kcal));
    if (same) same.grams = r1(same.grams + r.grams); else out.push({ ...r });
  }
  return out;
}

export function perServing(rows: DishRow[], servings: number) {
  const sum = (k: "kcal" | "protein" | "fat" | "carbs") => r1(rows.reduce((a, r) => a + (r[k] * r.grams) / 100, 0) / (servings > 0 ? servings : 1));
  return { kcal: Math.round(sum("kcal")), protein: sum("protein"), fat: sum("fat"), carbs: sum("carbs") };
}
