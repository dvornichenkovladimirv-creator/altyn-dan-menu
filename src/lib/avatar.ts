// Персонаж на экране «Тело»: его телосложение зависит от доли жира (или ИМТ, если замеров нет)
// и от того, как часто человек тренируется. Картинки нарисованы для мужского телосложения.

export type AvatarInput = { bodyFat: number | null; weightKg: number | null; heightCm: number | null; workouts28: number };
export type AvatarState = {
  fat: 1 | 2 | 3 | 4 | 5;      // 1 — много жира, 5 — сухой
  muscle: 0 | 1;               // 1 — регулярные тренировки
  image: string;
  basis: "fat" | "bmi";        // по чему определён уровень
  next: string | null;         // что нужно для следующего уровня
};

// Нижняя граница уровня: доля жира в % и ИМТ. Уровень 5 — всё, что ниже последней границы.
const FAT = [33, 27, 20, 14];
const BMI = [33, 29, 25.5, 22.5];
export const TRAINED = 8; // тренировок за 28 дней, чтобы персонаж стал мускулистее

const level = (value: number, bounds: number[]) => (bounds.findIndex((b) => value >= b) + 1 || 5) as AvatarState["fat"];
const r1 = (n: number) => Math.round(n * 10) / 10;
const ru = (n: number) => r1(n).toLocaleString("ru-RU");

export function avatar({ bodyFat, weightKg, heightCm, workouts28 }: AvatarInput): AvatarState | null {
  const bmi = weightKg && heightCm ? weightKg / (heightCm / 100) ** 2 : null;
  if (bodyFat == null && bmi == null) return null;
  const basis = bodyFat != null ? "fat" : "bmi";
  const fat = basis === "fat" ? level(bodyFat!, FAT) : level(bmi!, BMI);
  const muscle = workouts28 >= TRAINED ? 1 : 0;

  const steps: string[] = [];
  if (fat < 5) {
    if (basis === "fat") steps.push(`снизить долю жира до ${ru(FAT[fat - 1] - 0.1)} % (сейчас ${ru(bodyFat!)} %)`);
    else {
      const targetKg = (BMI[fat - 1] - 0.05) * (heightCm! / 100) ** 2;
      steps.push(`сбросить ещё ${ru(Math.max(0.1, weightKg! - targetKg))} кг`);
    }
  }
  if (!muscle) steps.push(`${TRAINED} тренировок за 4 недели (сейчас ${workouts28})`);
  return { fat, muscle, image: `/avatar/f${fat}-m${muscle}.webp`, basis, next: steps.length ? steps.join(" · ") : null };
}
