// Сон: длительность по времени отбоя и подъёма, оценка ночи и регулярность режима.
// Ориентир 7–9 часов — общая рекомендация для взрослых, а не медицинское назначение.

export const SLEEP_MIN = 7 * 60;
export const SLEEP_MAX = 9 * 60;

const toMinutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const isTime = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d/.test(v);
export const hhmm = (t: string) => t.slice(0, 5);

// Сколько минут между отбоем и подъёмом; подъём раньше отбоя по часам значит «на следующий день».
export function duration(bed: string, wake: string): number {
  return (toMinutes(wake) - toMinutes(bed) + 1440) % 1440;
}

export function formatSleep(minutes: number): string {
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
  return m ? `${h} ч ${m} мин` : `${h} ч`;
}

export type SleepVerdict = { image: "rested" | "tired"; text: string };

export function verdict(minutes: number, quality: number | null): SleepVerdict {
  const poor = quality != null && quality <= 2;
  if (minutes < 6 * 60) return { image: "tired", text: "Мало сна. Сегодня тренировка и аппетит могут даваться тяжелее — лягте пораньше." };
  if (minutes < SLEEP_MIN) return { image: "tired", text: "Чуть меньше нормы. Попробуйте сегодня лечь на полчаса раньше." };
  if (minutes > SLEEP_MAX + 30) return { image: poor ? "tired" : "rested", text: "Дольше обычного. Если так часто и нет бодрости — стоит обратить внимание на режим." };
  return poor ? { image: "tired", text: "По времени норма, но сон был неважный. Помогают прохлада, темнота и телефон подальше от кровати." }
    : { image: "rested", text: "Сон в норме — хорошая основа для дня." };
}

export type SleepNight = { day: string; bed_time: string; minutes: number; quality: number | null };
export type SleepStats = { nights: number; avgMinutes: number; avgQuality: number | null; inNorm: number; bedSpread: number; regular: boolean; avgBed: string };

// Сводка по ночам. Время отбоя считаем от полудня, чтобы 23:30 и 00:30 оказались рядом.
export function stats(nights: SleepNight[]): SleepStats | null {
  if (!nights.length) return null;
  const n = nights.length;
  const avgMinutes = Math.round(nights.reduce((a, x) => a + x.minutes, 0) / n);
  const rated = nights.filter((x) => x.quality != null);
  const beds = nights.map((x) => (toMinutes(x.bed_time) + 720) % 1440);
  const mean = beds.reduce((a, b) => a + b, 0) / n;
  const bedSpread = Math.round(Math.sqrt(beds.reduce((a, b) => a + (b - mean) ** 2, 0) / n));
  const avg = (Math.round(mean) + 720) % 1440;
  return {
    nights: n, avgMinutes,
    avgQuality: rated.length ? Math.round((rated.reduce((a, x) => a + x.quality!, 0) / rated.length) * 10) / 10 : null,
    inNorm: nights.filter((x) => x.minutes >= SLEEP_MIN && x.minutes <= SLEEP_MAX).length,
    bedSpread, regular: n >= 3 && bedSpread <= 45,
    avgBed: `${String(Math.floor(avg / 60)).padStart(2, "0")}:${String(avg % 60).padStart(2, "0")}`,
  };
}

// Время по Алматы (UTC+5 круглый год) для момента: дата и «ЧЧ:ММ».
export function almaty(at: Date): { day: string; time: string } {
  const local = new Date(at.getTime() + 5 * 3600_000).toISOString();
  return { day: local.slice(0, 10), time: local.slice(11, 16) };
}

// «Лёг в started, проснулся в now» → запись сна. null — слишком мало или слишком много, чтобы быть сном.
export function fromPending(started: Date, now: Date): { day: string; bed_time: string; wake_time: string; minutes: number } | null {
  const minutes = Math.round((now.getTime() - started.getTime()) / 60000);
  if (minutes < 30 || minutes > 1200) return null;
  const wake = almaty(now);
  return { day: wake.day, bed_time: almaty(started).time, wake_time: wake.time, minutes };
}

// Отметка «Ложусь» старше 20 часов уже не про эту ночь.
export const isFreshBedtime = (at: Date) => Date.now() - at.getTime() < 20 * 3600_000;
