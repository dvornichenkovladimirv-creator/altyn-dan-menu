"use client";

import { useActionState } from "react";
import { addRecipeEntry, type FormState } from "../../diary-actions";
import { MEALS, MEAL_KEYS, type Meal } from "@/lib/meals";

export function RecipeForm({ recipeId, day, meal }: { recipeId: number; day: string; meal: Meal }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addRecipeEntry, {});
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">Добавить в дневник</h2>
      <input type="hidden" name="recipe_id" value={recipeId} />
      <input type="hidden" name="day" value={day} />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="servings">Порций</label>
          <input id="servings" name="servings" inputMode="decimal" required defaultValue="1" className="field" />
        </div>
        <div>
          <label className="label" htmlFor="meal">Приём пищи</label>
          <select id="meal" name="meal" defaultValue={meal} className="field">
            {MEAL_KEYS.map((m) => <option key={m} value={m}>{MEALS[m]}</option>)}
          </select>
        </div>
      </div>
      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Добавляем…" : "Добавить"}</button>
    </form>
  );
}
