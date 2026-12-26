// Изменение количества у уже записанного продукта или блюда.
// Калории и БЖУ пересчитываются пропорционально, поэтому заново искать продукт не нужно.

export type DiaryEntry = {
  grams: number | null; servings: number | null; base_amount: number | null;
  kcal: number; protein: number; fat: number; carbs: number;
};
export type EntryPatch = Pick<DiaryEntry, "grams" | "servings" | "base_amount" | "kcal" | "protein" | "fat" | "carbs">;

const r1 = (n: number) => Math.round(n * 10) / 10;

// Текущее количество: граммы у продукта, порции у блюда.
export const amountOf = (e: Pick<DiaryEntry, "grams" | "servings">) => (e.grams != null ? Number(e.grams) : Number(e.servings ?? 0));
// Одна порция записи: с неё запись началась (или текущее количество, если не запомнено).
export const baseOf = (e: Pick<DiaryEntry, "grams" | "servings" | "base_amount">) => (e.base_amount != null ? Number(e.base_amount) : amountOf(e));
// Сколько порций сейчас записано: 1, 2, 2,5…
export const portionsOf = (e: Pick<DiaryEntry, "grams" | "servings" | "base_amount">) => {
  const base = baseOf(e);
  return base > 0 ? Math.round((amountOf(e) / base) * 100) / 100 : 1;
};

// Новое количество → новые значения записи. null — количество недопустимо.
export function rescale(e: DiaryEntry, next: number): EntryPatch | null {
  const cur = amountOf(e);
  const limit = e.grams != null ? 5000 : 20;
  if (!(cur > 0) || !Number.isFinite(next) || !(next > 0) || next > limit) return null;
  const k = next / cur;
  const amount = e.grams != null ? Math.round(next) : Math.round(next * 100) / 100;
  return {
    grams: e.grams != null ? amount : null,
    servings: e.grams != null ? null : amount,
    base_amount: baseOf(e),
    kcal: r1(Number(e.kcal) * k), protein: r1(Number(e.protein) * k), fat: r1(Number(e.fat) * k), carbs: r1(Number(e.carbs) * k),
  };
}

// Шаг на одну порцию вверх или вниз. null — меньше одной порции уже нельзя.
export function step(e: DiaryEntry, direction: 1 | -1): EntryPatch | null {
  const next = amountOf(e) + direction * baseOf(e);
  return next > baseOf(e) * 0.25 ? rescale(e, next) : null;
}
