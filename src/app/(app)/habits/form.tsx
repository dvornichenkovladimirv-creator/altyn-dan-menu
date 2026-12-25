"use client";

import { useActionState } from "react";
import { createHabit, type HabitState } from "../today-actions";

export function HabitForm({ count }: { count: number }) {
  const [state, action, pending] = useActionState<HabitState, FormData>(createHabit, {});
  return (
    <form action={action} key={count} className="card space-y-3">
      <h2 className="font-semibold">Новая привычка</h2>
      <input name="title" required minLength={2} maxLength={60} placeholder="Например: 10 000 шагов или Без сладкого" aria-label="Название привычки" className="field" />
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Тип привычки</legend>
        {[["build", "Выработать", "отмечаю, когда сделал"], ["quit", "Избавиться", "отмечаю срыв"]].map(([value, label, hint]) => (
          <label key={value} className="rounded-xl border border-line bg-surface p-3 text-center has-checked:border-accent has-checked:bg-accent-soft">
            <input type="radio" name="kind" value={value} defaultChecked={value === "build"} className="sr-only" />
            <span className="block font-medium">{label}</span>
            <span className="block text-xs text-muted">{hint}</span>
          </label>
        ))}
      </fieldset>
      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Сохраняем…" : "Добавить"}</button>
    </form>
  );
}
