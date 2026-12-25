// Расчёты по силовым подходам.

export type SetRow = { reps: number | null; weight_kg: number | null; minutes: number | null; distance_km: number | null };

// Оценка разового максимума по формуле Эпли. При 1 повторе равна весу; после 12 повторов формула ненадёжна.
export function estimate1rm(weight: number, reps: number): number | null {
  if (!(weight > 0) || reps < 1 || reps > 12) return null;
  return reps === 1 ? weight : Math.round(weight * (1 + reps / 30) * 10) / 10;
}

// Тоннаж: сумма «вес × повторы» по подходам.
export function volume(sets: SetRow[]): number {
  return Math.round(sets.reduce((a, s) => a + (s.reps ?? 0) * Number(s.weight_kg ?? 0), 0));
}

export function best1rm(sets: SetRow[]): number | null {
  const all = sets.map((s) => estimate1rm(Number(s.weight_kg ?? 0), s.reps ?? 0)).filter((v): v is number => v != null);
  return all.length ? Math.max(...all) : null;
}

const n = (v: number, d = 1) => Number(v).toLocaleString("ru-RU", { maximumFractionDigits: d });

export function formatSet(s: SetRow): string {
  if (s.reps != null) return Number(s.weight_kg ?? 0) > 0 ? `${n(Number(s.weight_kg))} × ${s.reps}` : `${s.reps} повт.`;
  const parts = [`${n(Number(s.minutes))} мин`];
  if (s.distance_km != null) parts.push(`${n(Number(s.distance_km), 2)} км`);
  return parts.join(" · ");
}
