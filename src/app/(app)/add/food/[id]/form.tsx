"use client";

import { useActionState, useState } from "react";
import { addFoodEntry, type FormState } from "../../../diary-actions";
import { ExtrasRow } from "@/components/extras";
import type { Extras } from "@/lib/extras";
import { MEALS, MEAL_KEYS, fmt, type Meal } from "@/lib/meals";

type Per100 = { kcal: number; protein: number; fat: number; carbs: number };

export function FoodForm({ foodId, per100, extras, day, meal }: { foodId: number; per100: Per100; extras: Extras; day: string; meal: Meal }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addFoodEntry, {});
  const [grams, setGrams] = useState("100");
  const g = Number(grams.replace(",", "."));
  const k = g > 0 ? g / 100 : 0;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="food_id" value={foodId} />
      <input type="hidden" name="day" value={day} />

      <div>
        <label className="label" htmlFor="grams">Вес, г</label>
        <input id="grams" name="grams" inputMode="decimal" required value={grams} onChange={(e) => setGrams(e.target.value)} className="field text-xl font-semibold" />
        <div className="mt-2 flex gap-2">
          {[50, 100, 150, 200, 250].map((v) => (
            <button key={v} type="button" onClick={() => setGrams(String(v))} className="flex-1 rounded-lg border border-line bg-surface py-2 text-sm font-medium">{v}</button>
          ))}
        </div>
      </div>

      <dl className="card grid grid-cols-4 gap-2 text-center" aria-live="polite">
        {([["Ккал", per100.kcal, 0], ["Белки", per100.protein, 1], ["Жиры", per100.fat, 1], ["Углеводы", per100.carbs, 1]] as const).map(([label, v, d]) => (
          <div key={label}>
            <dd className="text-lg font-semibold">{fmt(v * k, d)}</dd>
            <dt className="text-xs text-muted">{label}</dt>
          </div>
        ))}
        <ExtrasRow value={extras} k={k} className="col-span-4" />
      </dl>

      <fieldset>
        <legend className="label">Приём пищи</legend>
        <div className="grid grid-cols-4 gap-2">
          {MEAL_KEYS.map((m) => (
            <label key={m} className="flex items-center justify-center rounded-xl border border-line bg-surface py-2.5 text-sm font-medium has-checked:border-accent has-checked:bg-accent-soft">
              <input type="radio" name="meal" value={m} defaultChecked={m === meal} className="sr-only" />
              {MEALS[m]}
            </label>
          ))}
        </div>
      </fieldset>

      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Добавляем…" : "Добавить в дневник"}</button>
    </form>
  );
}
