// Реальный расход калорий: сколько съедено и как при этом менялся вес.
// Расход = среднее съеденное − изменение веса × 7700 ккал/кг. 7700 — общепринятая оценка энергии килограмма веса тела.
// Метод точен настолько, насколько полон дневник, поэтому при нехватке данных число не показываем.
import { weeklyRate, type WeightPoint } from "./weight.ts";

const KCAL_PER_KG = 7700;
export const NEED = { span: 14, weighings: 5, share: 0.8 } as const;
const WINDOW = 28;

const num = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

export type Energy =
  | { status: "ready"; tdee: number; avgKcal: number; ratePerWeek: number; days: number }
  | { status: "collecting"; span: number; weighings: number; fullDays: number; needDays: number }
  | { status: "odd"; tdee: number }; // число не похоже на правду: скорее всего, записана не вся еда

export type DayKcal = { day: string; kcal: number };

// bmr и formula — основной обмен и расход по формуле: по ним отсекаем неполные дни и неправдоподобный итог.
export function realEnergy(weights: WeightPoint[], intake: DayKcal[], today: string, bmr: number, formula: number): Energy {
  const recent = weights.filter((w) => num(today) - num(w.day) <= WINDOW && w.day <= today);
  const from = recent[0]?.day, to = recent[recent.length - 1]?.day;
  const span = from && to ? num(to) - num(from) : 0;

  // День считаем записанным полностью, если съедено хотя бы 60 % основного обмена. День последнего взвешивания не берём.
  const full = from && to ? intake.filter((d) => d.day >= from && d.day < to && d.kcal >= bmr * 0.6) : [];
  const needDays = Math.ceil(Math.max(span, NEED.span) * NEED.share);
  const rate = weeklyRate(recent, WINDOW);
  if (span < NEED.span || recent.length < NEED.weighings || full.length < needDays || rate == null)
    return { status: "collecting", span, weighings: recent.length, fullDays: full.length, needDays };

  const avgKcal = full.reduce((a, d) => a + d.kcal, 0) / full.length;
  const tdee = Math.round((avgKcal - (rate * KCAL_PER_KG) / 7) / 10) * 10;
  if (tdee < formula * 0.65 || tdee > formula * 1.4) return { status: "odd", tdee };
  return { status: "ready", tdee, avgKcal: Math.round(avgKcal), ratePerWeek: Math.round(rate * 100) / 100, days: full.length };
}
