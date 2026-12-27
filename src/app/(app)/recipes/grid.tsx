"use client";

import Link from "next/link";
import { useState } from "react";
import { MEALS, MEAL_KEYS, fmt, type Meal } from "@/lib/meals";
import { Cover } from "./cover";

export type Card = { id: number; title: string; meal: Meal; cook_minutes: number | null; photo_path: string | null; own: boolean; kcal: number; protein: number; fat: number; carbs: number };

// Фильтр по приёму пищи работает в браузере: все блюда уже загружены, переключение мгновенное.
export function RecipeGrid({ cards, initial }: { cards: Card[]; initial: Meal | null }) {
  const [meal, setMeal] = useState<Meal | "own" | null>(initial);
  const hasOwn = cards.some((c) => c.own);
  const rows = meal === "own" ? cards.filter((c) => c.own) : meal ? cards.filter((c) => c.meal === meal) : cards;
  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium ${active ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface"}`;

  return (
    <>
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4" aria-label="Приём пищи">
        <button type="button" aria-pressed={!meal} onClick={() => setMeal(null)} className={chip(!meal)}>Все</button>
        {hasOwn && <button type="button" aria-pressed={meal === "own"} onClick={() => setMeal("own")} className={chip(meal === "own")}>Мои</button>}
        {MEAL_KEYS.map((m) => (
          <button key={m} type="button" aria-pressed={meal === m} onClick={() => setMeal(m)} className={chip(meal === m)}>{MEALS[m]}</button>
        ))}
      </nav>

      <ul className="grid grid-cols-2 gap-3">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/recipes/${r.id}`} className="block overflow-hidden rounded-2xl border border-line bg-surface">
              <Cover path={r.photo_path} title={r.title} meal={r.meal} className="aspect-[4/3] w-full" />
              <div className="p-3">
                <p className="line-clamp-2 min-h-10 text-sm font-semibold leading-5">{r.title}</p>
                <p className="mt-1.5 text-sm font-semibold">{fmt(r.kcal)} ккал</p>
                <p className="text-xs text-muted">
                  Б {fmt(r.protein)} · Ж {fmt(r.fat)} · У {fmt(r.carbs)}{r.cook_minutes ? ` · ${r.cook_minutes} мин` : ""}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="card text-muted">Блюд в этом разделе пока нет.</p>}
    </>
  );
}
