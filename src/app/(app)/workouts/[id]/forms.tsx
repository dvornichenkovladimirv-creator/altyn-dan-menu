"use client";

import { useActionState, useState } from "react";
import { addExercise, addSet, createExercise, updateWorkout, type WorkoutState } from "../actions";

export function SetForm({ workoutId, weId, kind, last }: {
  workoutId: number; weId: number; kind: "strength" | "cardio"; last: { a: string; b: string };
}) {
  const [state, action, pending] = useActionState<WorkoutState, FormData>(addSet, {});
  const [a, b] = kind === "cardio" ? [["minutes", "мин"], ["distance_km", "км"]] : [["weight_kg", "кг"], ["reps", "повт."]];
  return (
    <form action={action} className="mt-2">
      <input type="hidden" name="workout_id" value={workoutId} />
      <input type="hidden" name="we_id" value={weId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
        {[[a, last.a], [b, last.b]].map(([[name, unit], value]) => (
          <label key={name as string} className="relative block">
            <span className="sr-only">{unit}</span>
            <input name={name as string} inputMode="decimal" defaultValue={value as string}
              required={name === "reps" || name === "minutes"} className="field !py-2.5 pr-12" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{unit}</span>
          </label>
        ))}
        <button className="rounded-xl bg-accent px-4 py-2.5 font-semibold text-on-accent disabled:opacity-60" disabled={pending}
          aria-label="Добавить подход">{pending ? "…" : "+"}</button>
      </div>
      {state.error && <p role="alert" className="mt-1 text-sm text-protein">{state.error}</p>}
    </form>
  );
}

type Exercise = { id: number; name: string; muscle: string; kind: string; own: boolean };

export function ExercisePicker({ workoutId, exercises, open }: { workoutId: number; exercises: Exercise[]; open: boolean }) {
  const [q, setQ] = useState("");
  const [state, action, pending] = useActionState<WorkoutState, FormData>(createExercise, {});
  const needle = q.trim().toLowerCase();
  const found = needle ? exercises.filter((e) => e.name.toLowerCase().includes(needle) || e.muscle.toLowerCase().includes(needle)) : exercises;
  const groups = [...new Set(found.map((e) => e.muscle))];

  return (
    <details className="card" open={open}>
      <summary className="cursor-pointer font-semibold text-accent">+ Добавить упражнение</summary>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Жим, спина, бег…" aria-label="Поиск упражнения" className="field mt-3" />
      <div className="mt-2 max-h-80 overflow-y-auto">
        {groups.map((g) => (
          <div key={g}>
            <p className="sticky top-0 bg-surface py-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{g}</p>
            <ul>
              {found.filter((e) => e.muscle === g).map((e) => (
                <li key={e.id}>
                  <form action={addExercise}>
                    <input type="hidden" name="workout_id" value={workoutId} />
                    <input type="hidden" name="exercise_id" value={e.id} />
                    <button className="w-full py-2.5 text-left">{e.name}{e.own && <span className="text-sm text-muted"> · моё</span>}</button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {found.length === 0 && <p className="py-2 text-sm text-muted">Такого упражнения нет в справочнике — добавьте своё ниже.</p>}
      </div>

      <form action={action} className="mt-3 space-y-2 border-t border-line pt-3">
        <input type="hidden" name="workout_id" value={workoutId} />
        <p className="text-sm font-medium">Своё упражнение</p>
        <input name="name" required minLength={2} maxLength={80} defaultValue={q} key={q} placeholder="Название" aria-label="Название своего упражнения" className="field" />
        <div className="grid grid-cols-2 gap-2">
          <input name="muscle" placeholder="Группа мышц" aria-label="Группа мышц" maxLength={40} className="field" />
          <select name="kind" aria-label="Тип" className="field">
            <option value="strength">Вес и повторы</option>
            <option value="cardio">Время и дистанция</option>
          </select>
        </div>
        {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
        <button className="btn !bg-surface !text-accent border border-line" disabled={pending}>{pending ? "Сохраняем…" : "Создать и добавить"}</button>
      </form>
    </details>
  );
}

export function WorkoutMeta({ id, title, day, note, max }: { id: number; title: string; day: string; note: string; max: string }) {
  const [state, action, pending] = useActionState<WorkoutState, FormData>(updateWorkout, {});
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label" htmlFor="title">Название</label><input id="title" name="title" required maxLength={80} defaultValue={title} className="field" /></div>
        <div><label className="label" htmlFor="day">Дата</label><input id="day" name="day" type="date" required defaultValue={day} max={max} className="field" /></div>
      </div>
      <div><label className="label" htmlFor="note">Заметка</label><textarea id="note" name="note" maxLength={500} rows={2} defaultValue={note} className="field" /></div>
      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
      <button className="btn !bg-surface !text-accent border border-line" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить"}</button>
    </form>
  );
}
