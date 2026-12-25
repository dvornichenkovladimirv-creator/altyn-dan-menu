// Настроение персонажа на главном экране — по тому, как идёт день по калориям.
export type Mood = { image: "happy" | "neutral" | "worried"; text: string };

export function mood(eaten: number, target: number, isToday: boolean): Mood {
  const share = target > 0 ? eaten / target : 0;
  if (eaten === 0) return { image: "neutral", text: isToday ? "Начнём день? Запишите первый приём пищи." : "В этот день записей о еде нет." };
  if (share > 1.1) return { image: "worried", text: `Перебор на ${Math.round((share - 1) * 100)} %. Бывает — завтра вернёмся в норму.` };
  if (share >= 0.93) return { image: "happy", text: "Калории в норме — отличный день!" };
  if (share >= 0.5) return { image: "happy", text: "Хорошо идём, до нормы осталось немного." };
  return { image: "neutral", text: "День только набирает ход — не пропускайте приёмы пищи." };
}
