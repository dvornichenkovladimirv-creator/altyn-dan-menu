"use client";

import { useActionState, useState, type FormEvent } from "react";
import { checkDaily, checkSet } from "@/lib/ops";
import { today } from "@/lib/dates";
import { addOp, useOps } from "@/lib/outbox";
import { formatSet } from "@/lib/training";
import { addExercise, createExercise, updateWorkout, type WorkoutState } from "../actions";

const FULL = "Телефон не дал сохранить запись: освободите память.";

// Подход сразу появляется в списке и лежит в очереди на телефоне, пока его не примет сервер.
// item — номер упражнения ежедневной тренировки вместо weId: самой тренировки на сегодня ещё может не быть.
export function SetForm({ weId = 0, item, kind, last, done }: { weId?: number; item?: number; kind: "strength" | "cardio"; last: { a: string; b: string }; done: number }) {
  const [error, setError] = useState("");
  const waiting = useOps().flatMap((o) => (item == null ? o.kind === "set" && o.data.we === weId : o.kind === "daily" && o.data.item === item && o.data.day === today())
    ? [{ id: o.id, set: { reps: null, weight_kg: null, minutes: null, distance_km: null, ...o.data } }] : []);
  const cardio = kind === "cardio";
  const fields = cardio ? [["minutes", "мин", last.a], ["distance_km", "км", last.b]] : [["weight_kg", "кг", last.a], ["reps", "повт.", last.b]];
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (item != null) {
      const d = checkDaily(today(), item, values);
      if ("error" in d) return setError(d.error);
      return setError(addOp({ kind: "daily", data: d.data }) ? "" : FULL);
    }
    const r = checkSet(weId, cardio, values);
    if ("error" in r) return setError(r.error);
    setError(addOp({ kind: "set", data: r.data }) ? "" : FULL);
  }
  return (
    <>
      {waiting.length > 0 && (
        <ol className={`divide-y divide-line ${done ? "border-t border-line" : "mt-2"}`} start={done + 1}>
          {waiting.map((o, i) => (
            <li key={o.id} className="flex items-center justify-between py-1.5">
              <span><span className="mr-3 inline-block w-5 text-sm text-muted">{done + i + 1}</span><b className="tabular-nums">{formatSet(o.set)}</b></span>
              <span className="text-xs text-muted">отправляется…</span>
            </li>
          ))}
        </ol>
      )}
      <form onSubmit={submit} data-offline className="mt-2">
        <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
          {fields.map(([name, unit, value]) => (
            <label key={name} className="relative block">
              <span className="sr-only">{unit}</span>
              <input name={name} inputMode="decimal" defaultValue={value} required={name === "reps" || name === "minutes"} className="field !py-2.5 pr-12" />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{unit}</span>
            </label>
          ))}
          <button className="rounded-xl bg-accent px-4 py-2.5 font-semibold text-on-accent" aria-label="Добавить подход">+</button>
        </div>
        {error && <p role="alert" className="mt-1 text-sm text-protein">{error}</p>}
      </form>
    </>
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
