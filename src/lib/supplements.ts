// Витамины и добавки: время приёма и справка. Справка не назначает дозу: её пользователь берёт с банки или у врача.
export const SLOTS = { morning: "Утро", day: "День", evening: "Вечер" } as const;
export type Slot = keyof typeof SLOTS;
export const SLOT_KEYS = Object.keys(SLOTS) as Slot[];
export const isSlot = (v: unknown): v is Slot => typeof v === "string" && Object.hasOwn(SLOTS, v);

export type Supplement = { id: number; title: string; dose: string | null; slot: Slot; start_day: string; supplement_marks: { day: string }[] };

// Пределы — NIH ODS и EFSA для здоровых взрослых; lab — как показатель называется в бланке.
export type Preset = { title: string; slot: Slot; how: string; limit: string; lab?: RegExp };
export const PRESETS: Preset[] = [
  { title: "Цинк", slot: "morning", how: "Если на пустой желудок тошнит, принимайте с едой. Тестостерон поднимает при нехватке цинка; у тех, кому его хватает, эффекта в исследовании не было.", limit: "Предел в день вместе с едой: 25 мг в Европе, 40 мг в США.", lab: /цинк|zinc/i },
  { title: "Омега-3", slot: "day", how: "Принимайте с едой, в которой есть жир. Если пьёте препараты для разжижения крови, сначала спросите врача.", limit: "До 5 г ЭПК и ДГК в день в добавках считаются безопасными." },
  { title: "Магний", slot: "evening", how: "На банке часто указан вес соединения, а не самого магния: ищите строку «магний, мг».", limit: "Предел из добавок в день: 250 мг магния в Европе, 350 мг в США. Больше — частая причина поноса.", lab: /магни|magnes/i },
  { title: "Витамин D", slot: "morning", how: "Принимайте с едой. Перед курсом лучше сдать анализ 25-OH.", limit: "Предел в день без назначения врача: 4000 МЕ (100 мкг).", lab: /витамин\s*[dд](?![а-яa-z])|25-?\s*\(?oh|25-?\s*\(?он/i },
];

// Сколько дней из последних n отмечено; дни до начала приёма не считаем.
export function takenOf(marks: string[], startDay: string, days: string[]): { taken: number; of: number } {
  const active = days.filter((d) => d >= startDay), set = new Set(marks);
  return { taken: active.filter((d) => set.has(d)).length, of: active.length };
}
