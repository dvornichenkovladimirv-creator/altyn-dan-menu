"use client";

import { useActionState } from "react";
import { createFood, type FormState } from "../../diary-actions";

export function NewFoodForm({ day, meal, name, barcode }: { day: string; meal: string; name: string; barcode: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createFood, {});
  const v = state.values ?? { name };

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="meal" value={meal} />
      <input type="hidden" name="barcode" value={barcode} />
      <div>
        <label className="label" htmlFor="name">Название</label>
        <input id="name" name="name" required minLength={2} maxLength={120} defaultValue={v.name} className="field" />
      </div>
      <p className="text-sm text-muted">Значения на 100 г — как на упаковке.</p>
      <div className="grid grid-cols-2 gap-2">
        {[["kcal", "Калории, ккал"], ["protein", "Белки, г"], ["fat", "Жиры, г"], ["carbs", "Углеводы, г"]].map(([k, label]) => (
          <div key={k}>
            <label className="label" htmlFor={k}>{label}</label>
            <input id={k} name={k} inputMode="decimal" required defaultValue={v[k]} className="field" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[["fiber", "Клетчатка, г"], ["sugar", "Сахар, г"], ["salt", "Соль, г"]].map(([k, label]) => (
          <div key={k}>
            <label className="label" htmlFor={k}>{label}</label>
            <input id={k} name={k} inputMode="decimal" defaultValue={v[k]} className="field" />
          </div>
        ))}
        <p className="col-span-3 text-xs text-muted">Если на упаковке этого нет, оставьте пустым.</p>
      </div>
      <label className="card flex items-center justify-between gap-3">
        <span className="font-medium">Содержит свинину или алкоголь</span>
        <input type="checkbox" name="not_halal" defaultChecked={v.not_halal === "on"} className="size-5 accent-(--accent)" />
      </label>
      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить продукт"}</button>
    </form>
  );
}
