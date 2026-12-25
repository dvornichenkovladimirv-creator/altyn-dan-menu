// Серии по привычкам и ориентир по воде.

export type HabitKind = "build" | "quit";
const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

// build: сколько дней подряд привычка отмечена. Сегодняшний день без отметки серию не рвёт —
// его ещё можно закрыть; серия считается по вчерашний день.
// quit: сколько дней прошло без срыва (отметка = срыв); в день срыва серия равна нулю.
export function streak(kind: HabitKind, marks: string[], today: string, startDay: string): number {
  const set = new Set(marks);
  if (kind === "quit") {
    const last = marks.filter((d) => d <= today).sort().pop();
    return last ? dayNumber(today) - dayNumber(last) : Math.max(0, dayNumber(today) - dayNumber(startDay));
  }
  let d = dayNumber(today);
  if (!set.has(today)) d -= 1;
  let n = 0;
  while (set.has(new Date(d * 86_400_000).toISOString().slice(0, 10))) { n += 1; d -= 1; }
  return n;
}

export function daysWord(n: number): string {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return "день";
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return "дня";
  return "дней";
}

// Ориентир по воде: 30 мл на кг веса, округление до 250 мл, в пределах 1,5–4 л.
// Это общее практическое правило, а не медицинская норма.
export function waterGoal(weightKg: number | null): number {
  const raw = weightKg ? weightKg * 30 : 2000;
  return Math.min(4000, Math.max(1500, Math.round(raw / 250) * 250));
}
