// Шаги с часов: сумма по дням и ориентир на день.
export const STEP_GOAL = 8000; // общий ориентир для взрослого, не медицинская норма

export type StepRecord = { day: string; steps: number };

export function stepsByDay(records: StepRecord[], days: string[]): { day: string; steps: number }[] {
  const sum = new Map<string, number>();
  for (const r of records) sum.set(r.day, (sum.get(r.day) ?? 0) + Number(r.steps));
  return days.map((day) => ({ day, steps: sum.get(day) ?? 0 }));
}

export function stepsNote(today: number, goal = STEP_GOAL): string {
  if (today >= goal) return "Ориентир на день пройден.";
  const left = goal - today;
  // 1000 шагов — примерно 10 минут ходьбы.
  return `До ориентира ${left.toLocaleString("ru-RU")} шагов — это около ${Math.max(5, Math.round(left / 100 / 5) * 5)} минут ходьбы.`;
}
