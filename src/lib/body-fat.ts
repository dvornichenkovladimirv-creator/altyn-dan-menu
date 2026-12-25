// Оценка процента жира по обхватам — метод ВМС США (Hodgdon, Beckett, 1984), размеры в сантиметрах.
// Мужчины: талия, шея, рост. Женщины: талия, бёдра, шея, рост.
// Это оценка с погрешностью порядка 3–4 процентных пунктов, а не измерение.

export type BodyFatInput = { sex: "male" | "female"; heightCm: number; neckCm: number; waistCm: number; hipsCm?: number | null };

export function estimateBodyFat(i: BodyFatInput): number | null {
  const { sex, heightCm: h, neckCm: n, waistCm: w } = i;
  if (!(h > 0) || !(n > 0) || !(w > 0)) return null;
  let density: number;
  if (sex === "male") {
    if (w - n <= 0) return null;
    density = 1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h);
  } else {
    const hips = i.hipsCm ?? 0;
    if (!(hips > 0) || w + hips - n <= 0) return null;
    density = 1.29579 - 0.35004 * Math.log10(w + hips - n) + 0.221 * Math.log10(h);
  }
  const pct = 495 / density - 450;
  // За пределами 2–70 % формула заведомо не работает — такие значения не показываем.
  return pct >= 2 && pct <= 70 ? Math.round(pct * 10) / 10 : null;
}
