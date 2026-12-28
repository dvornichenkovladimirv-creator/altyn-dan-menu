// Записи, которые можно сделать без сети: подход и вода. Проверка общая для телефона и сервера.
export type SetData = { we: number; reps: number | null; weight_kg: number | null; minutes: number | null; distance_km: number | null };
export type WaterData = { day: string; ml: number };
// Подход ежедневной тренировки: item — номер упражнения в программе, тренировку на этот день создаёт сервер.
export type DailyData = { day: string; item: number; reps: number; weight_kg: number };
export type Op = { id: string; kind: "set"; data: SetData } | { id: string; kind: "water"; data: WaterData } | { id: string; kind: "daily"; data: DailyData };

export const MAX_OPS = 100; // за одну отправку

const num = (v: unknown): number | null => {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};
const bad = (v: number | null, min: number, max: number) => v != null && !(v >= min && v <= max);

export function checkSet(we: unknown, cardio: boolean, f: { reps?: unknown; weight_kg?: unknown; minutes?: unknown; distance_km?: unknown }): { data: SetData } | { error: string } {
  const id = Number(we);
  if (!Number.isSafeInteger(id) || id <= 0) return { error: "Упражнение не найдено" };
  if (cardio) {
    const minutes = num(f.minutes), distance = num(f.distance_km);
    if (minutes == null || bad(minutes, 0.1, 1000)) return { error: "Время — от 0,1 до 1000 минут" };
    if (bad(distance, 0.01, 500)) return { error: "Дистанция — до 500 км" };
    return { data: { we: id, reps: null, weight_kg: null, minutes, distance_km: distance } };
  }
  const reps = num(f.reps), weight = num(f.weight_kg);
  if (reps == null || bad(reps, 1, 500) || !Number.isInteger(reps)) return { error: "Повторы — целое число от 1 до 500" };
  if (bad(weight, 0, 600)) return { error: "Вес — от 0 до 600 кг" };
  return { data: { we: id, reps, weight_kg: weight ?? 0, minutes: null, distance_km: null } };
}

export function checkDaily(day: unknown, item: unknown, f: { reps?: unknown; weight_kg?: unknown }): { data: DailyData } | { error: string } {
  if (typeof day !== "string" || !DAY.test(day) || !Number.isInteger(item) || (item as number) < 0) return { error: "Упражнение не найдено" };
  const r = checkSet(1, false, f);
  return "error" in r ? r : { data: { day, item: item as number, reps: r.data.reps!, weight_kg: r.data.weight_kg! } };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Приводит присланное к известному виду; чужие поля отбрасываются. null — запись негодная.
export function cleanOp(raw: unknown): Op | null {
  const o = raw as { id?: unknown; kind?: unknown; data?: Record<string, unknown> } | null;
  if (!o || typeof o.id !== "string" || !UUID.test(o.id) || !o.data || typeof o.data !== "object") return null;
  if (o.kind === "set") {
    const r = checkSet(o.data.we, o.data.reps == null, o.data);
    return "data" in r ? { id: o.id, kind: "set", data: r.data } : null;
  }
  if (o.kind === "daily") {
    const r = checkDaily(o.data.day, o.data.item, o.data);
    return "data" in r ? { id: o.id, kind: "daily", data: r.data } : null;
  }
  if (o.kind === "water") {
    const { day, ml } = o.data;
    return typeof day === "string" && DAY.test(day) && [250, 500, -250].includes(ml as number) ? { id: o.id, kind: "water", data: { day, ml: ml as number } } : null;
  }
  return null;
}

// Что показать, пока вода не ушла на сервер. Порядок важен: ниже нуля объём не опускается.
export function waterWith(ops: Op[], day: string, ml: number): number {
  return ops.reduce((sum, o) => (o.kind === "water" && o.data.day === day ? Math.max(0, sum + o.data.ml) : sum), ml);
}
