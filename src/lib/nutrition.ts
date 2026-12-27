// Расчёт суточной нормы калорий и БЖУ.
// Основной обмен — формула Миффлина — Сан Жеора.

export type Sex = "male" | "female";
export type Activity = "sedentary" | "light" | "moderate" | "high" | "very_high";
export type Goal = "lose" | "maintain" | "gain";

export const ACTIVITY: Record<Activity, { label: string; factor: number }> = {
  sedentary: { label: "Сидячий образ жизни", factor: 1.2 },
  light: { label: "Лёгкая активность, 1–3 тренировки в неделю", factor: 1.375 },
  moderate: { label: "Умеренная, 3–5 тренировок в неделю", factor: 1.55 },
  high: { label: "Высокая, 6–7 тренировок в неделю", factor: 1.725 },
  very_high: { label: "Очень высокая, физический труд или 2 тренировки в день", factor: 1.9 },
};

export const GOAL: Record<Goal, { label: string; kcalFactor: number; proteinPerKg: number }> = {
  lose: { label: "Снижение веса", kcalFactor: 0.85, proteinPerKg: 1.8 },
  maintain: { label: "Удержание веса", kcalFactor: 1, proteinPerKg: 1.6 },
  gain: { label: "Набор массы", kcalFactor: 1.1, proteinPerKg: 1.8 },
};

const FAT_PER_KG = 0.9;
const MIN_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };

export type Body = {
  sex: Sex;
  birthDate: string; // ГГГГ-ММ-ДД
  heightCm: number;
  weightKg: number;
  activity: Activity;
  goal: Goal;
};

export type Targets = { kcal: number; protein: number; fat: number; carbs: number };

export function ageOn(birthDate: string, today: Date = new Date()): number {
  const [y, m, d] = birthDate.split("-").map(Number);
  let age = today.getFullYear() - y;
  const hadBirthday =
    today.getMonth() + 1 > m || (today.getMonth() + 1 === m && today.getDate() >= d);
  if (!hadBirthday) age -= 1;
  return age;
}

export function bmr(b: Pick<Body, "sex" | "birthDate" | "heightCm" | "weightKg">, today?: Date): number {
  const base = 10 * b.weightKg + 6.25 * b.heightCm - 5 * ageOn(b.birthDate, today);
  return base + (b.sex === "male" ? 5 : -161);
}

// Норма калорий из суточного расхода с учётом цели и нижней безопасной границы.
export function kcalFor(tdee: number, goal: Goal, sex: Sex): number {
  return Math.max(MIN_KCAL[sex], Math.round((tdee * GOAL[goal].kcalFactor) / 10) * 10);
}

// Калории под нужный темп (кг в неделю, минус — снижение). null — вышло бы ниже безопасной границы.
export function kcalForRate(tdee: number, perWeek: number, sex: Sex): number | null {
  const kcal = Math.round((tdee + (perWeek * 7700) / 7) / 10) * 10;
  return kcal >= MIN_KCAL[sex] ? kcal : null;
}

export function calcTargets(b: Body, today?: Date): Targets & { bmr: number; tdee: number } {
  const basal = bmr(b, today);
  const tdee = basal * ACTIVITY[b.activity].factor;
  const kcal = kcalFor(tdee, b.goal, b.sex);
  const protein = Math.round(b.weightKg * GOAL[b.goal].proteinPerKg);
  const fat = Math.round(b.weightKg * FAT_PER_KG);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, fat, carbs, bmr: Math.round(basal), tdee: Math.round(tdee) };
}

export type Overrides = Partial<Record<keyof Targets, number | null>>;

// Ручные значения перекрывают расчётные по каждому показателю отдельно.
// Углеводы, если не заданы вручную, пересчитываются как остаток калорий,
// чтобы БЖУ сходились с итоговой нормой.
export function applyOverrides(calc: Targets, o: Overrides): Targets {
  const kcal = o.kcal ?? calc.kcal;
  const protein = o.protein ?? calc.protein;
  const fat = o.fat ?? calc.fat;
  const carbs = o.carbs ?? Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, fat, carbs };
}
