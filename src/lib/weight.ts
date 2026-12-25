// Тренд и прогноз по весу. Ежедневные колебания (вода, еда) сглаживаются,
// чтобы было видно направление, а не шум.

export type WeightPoint = { day: string; kg: number };

const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

// Экспоненциальное сглаживание с учётом пропущенных дней: чем больше разрыв, тем сильнее новое значение.
// 0,25 в день: при ровном снижении тренд отстаёт от фактического веса примерно на три дня, а не на девять.
export function trend(points: WeightPoint[], alphaPerDay = 0.25): number[] {
  const out: number[] = [];
  points.forEach((p, i) => {
    if (i === 0) { out.push(p.kg); return; }
    const gap = Math.max(1, dayNumber(p.day) - dayNumber(points[i - 1].day));
    const alpha = 1 - (1 - alphaPerDay) ** gap;
    out.push(out[i - 1] + alpha * (p.kg - out[i - 1]));
  });
  return out;
}

// Скорость изменения в кг за неделю: линейная регрессия по записям последних windowDays дней.
export function weeklyRate(points: WeightPoint[], windowDays = 28): number | null {
  if (points.length < 2) return null;
  const last = dayNumber(points[points.length - 1].day);
  const recent = points.filter((p) => last - dayNumber(p.day) <= windowDays);
  if (recent.length < 3 || dayNumber(recent[recent.length - 1].day) - dayNumber(recent[0].day) < 7) return null;
  const xs = recent.map((p) => dayNumber(p.day) - last);
  const ys = recent.map((p) => p.kg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  if (den === 0) return null;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den;
  return slope * 7;
}

// Сколько недель до цели при текущей скорости; null, если движения к цели нет.
export function weeksToTarget(current: number, target: number, ratePerWeek: number | null): number | null {
  if (ratePerWeek == null) return null;
  const diff = target - current;
  if (Math.abs(diff) < 0.1) return 0;
  if (Math.abs(ratePerWeek) < 0.05 || Math.sign(diff) !== Math.sign(ratePerWeek)) return null;
  return Math.ceil(diff / ratePerWeek);
}

export function changeOver(points: WeightPoint[], days: number): number | null {
  if (points.length < 2) return null;
  const lastPoint = points[points.length - 1];
  const from = dayNumber(lastPoint.day) - days;
  // Берём ближайшую запись не позже начала периода, допуская разрыв до половины периода.
  const base = [...points].reverse().find((p) => dayNumber(p.day) <= from);
  if (!base || from - dayNumber(base.day) > days / 2) return null;
  return Math.round((lastPoint.kg - base.kg) * 10) / 10;
}
