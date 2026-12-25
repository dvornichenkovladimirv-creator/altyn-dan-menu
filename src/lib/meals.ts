export type Meal = "breakfast" | "lunch" | "dinner" | "snack";

export const MEALS: Record<Meal, string> = {
  breakfast: "Завтрак",
  lunch: "Обед",
  dinner: "Ужин",
  snack: "Перекус",
};

export const MEAL_KEYS = Object.keys(MEALS) as Meal[];

export function isMeal(v: unknown): v is Meal {
  return typeof v === "string" && v in MEALS;
}

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
