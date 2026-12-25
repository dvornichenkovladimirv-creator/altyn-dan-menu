"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileState } from "./actions";
import { ACTIVITY, GOAL } from "@/lib/nutrition";

export function ProfileForm({ initial, isNew }: { initial: Record<string, string>; isNew: boolean }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  const v = state.values ?? initial;
  const halal = state.values ? state.values.halal === "on" : initial.halal === "on";

  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="name">Имя</label>
        <input id="name" name="name" defaultValue={v.name} className="field" autoComplete="given-name" />
      </div>

      <fieldset>
        <legend className="label">Пол</legend>
        <div className="grid grid-cols-2 gap-2">
          {[["male", "Мужской"], ["female", "Женский"]].map(([value, label]) => (
            <label key={value} className="flex items-center justify-center rounded-xl border border-line bg-surface py-3 font-medium has-checked:border-accent has-checked:bg-accent-soft">
              <input type="radio" name="sex" value={value} defaultChecked={v.sex === value} required className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="birth_date">Дата рождения</label>
        <input id="birth_date" name="birth_date" type="date" required defaultValue={v.birth_date} className="field" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="height_cm">Рост, см</label>
          <input id="height_cm" name="height_cm" inputMode="decimal" required defaultValue={v.height_cm} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="weight_kg">Вес, кг</label>
          <input id="weight_kg" name="weight_kg" inputMode="decimal" required defaultValue={v.weight_kg} className="field" />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="activity">Активность</label>
        {/* key: после неудачной отправки React сбрасывает форму, и select без пересоздания теряет выбор */}
        <select key={v.activity ?? ""} id="activity" name="activity" required defaultValue={v.activity ?? ""} className="field">
          <option value="" disabled>Выберите</option>
          {Object.entries(ACTIVITY).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="goal">Цель</label>
        <select key={v.goal ?? ""} id="goal" name="goal" required defaultValue={v.goal ?? ""} className="field">
          <option value="" disabled>Выберите</option>
          {Object.entries(GOAL).map(([k, g]) => <option key={k} value={k}>{g.label}</option>)}
        </select>
      </div>

      <label className="card flex items-center justify-between gap-3">
        <span>
          <span className="block font-medium">Только халяль</span>
          <span className="block text-sm text-muted">Блюда и рационы без свинины и алкоголя</span>
        </span>
        <input type="checkbox" name="halal" defaultChecked={halal} className="size-5 accent-(--accent)" />
      </label>

      <details className="card" open={["kcal_override", "protein_override", "fat_override", "carbs_override"].some((k) => v[k])}>
        <summary className="cursor-pointer font-medium">Задать норму вручную</summary>
        <p className="mt-2 text-sm text-muted">Пустое поле — значение считается автоматически.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[["kcal_override", "Калории, ккал"], ["protein_override", "Белки, г"], ["fat_override", "Жиры, г"], ["carbs_override", "Углеводы, г"]].map(([k, label]) => (
            <div key={k}>
              <label className="label" htmlFor={k}>{label}</label>
              <input id={k} name={k} inputMode="numeric" defaultValue={v[k]} className="field" />
            </div>
          ))}
        </div>
      </details>

      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}

      <button className="btn" disabled={pending}>
        {pending ? "Сохраняем…" : isNew ? "Рассчитать норму" : "Сохранить"}
      </button>
    </form>
  );
}
