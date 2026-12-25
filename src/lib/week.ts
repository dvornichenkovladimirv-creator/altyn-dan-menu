// Недельная сводка: средние за последние 7 дней и короткий вывод.

export type WeekDay = { day: string; kcal: number; water: number };
export type WeekSummary = {
  loggedDays: number;      // дней, где записана еда
  avgKcal: number | null;  // среднее по дням с записями
  avgWater: number | null; // среднее по дням с записью воды, мл
  workouts: number;
  weightChange: number | null;
  verdict: string;
};

export function summarize(days: WeekDay[], targetKcal: number, workouts: number, weightChange: number | null, goal: "lose" | "maintain" | "gain"): WeekSummary {
  const fed = days.filter((d) => d.kcal > 0);
  const wet = days.filter((d) => d.water > 0);
  const avgKcal = fed.length ? Math.round(fed.reduce((a, d) => a + d.kcal, 0) / fed.length) : null;
  const avgWater = wet.length ? Math.round(wet.reduce((a, d) => a + d.water, 0) / wet.length) : null;

  let verdict: string;
  if (fed.length < 3) {
    verdict = "Мало записей о еде за неделю — выводы делать рано. Записывайте хотя бы 4–5 дней.";
  } else {
    const diff = (avgKcal! - targetKcal) / targetKcal;
    const food = Math.abs(diff) <= 0.07 ? "Калории в среднем на уровне нормы."
      : diff > 0 ? `В среднем на ${Math.round(diff * 100)} % выше нормы.`
      : `В среднем на ${Math.round(-diff * 100)} % ниже нормы.`;
    let weight = "";
    if (weightChange != null) {
      const moving = goal === "lose" ? weightChange < -0.1 : goal === "gain" ? weightChange > 0.1 : Math.abs(weightChange) <= 0.5;
      weight = moving ? " Вес движется к цели." : goal === "maintain" ? " Вес заметно изменился — проверьте норму." : " Вес к цели пока не движется.";
    }
    verdict = food + weight;
  }
  return { loggedDays: fed.length, avgKcal, avgWater, workouts, weightChange, verdict };
}
