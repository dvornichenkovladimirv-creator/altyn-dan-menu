"use client";

import { useActionState, useState, useTransition } from "react";
import { saveMeasurements, saveTarget, saveWeight, uploadPhoto, type BodyState } from "./actions";
import { MEASURES } from "./measures";

export function WeightForm({ day, lastKg }: { day: string; lastKg: string }) {
  const [state, action, pending] = useActionState<BodyState, FormData>(saveWeight, {});
  return (
    <form action={action} data-clip="weigh" className="mt-3 space-y-2">
      <div className="grid grid-cols-2 items-end gap-2">
        <div>
          <label className="label" htmlFor="w-kg">Вес, кг</label>
          <input id="w-kg" name="kg" inputMode="decimal" required placeholder={lastKg} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="w-day">Дата</label>
          <input id="w-day" name="day" type="date" required defaultValue={day} max={day} className="field" />
        </div>
      </div>
      <button className="btn" disabled={pending}>{pending ? "Записываем…" : "Записать"}</button>
      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
    </form>
  );
}

export function TargetForm({ target, date, min }: { target: string; date: string; min: string }) {
  const [state, action, pending] = useActionState<BodyState, FormData>(saveTarget, {});
  return (
    <form action={action} className="mt-3 space-y-2">
      <div className="grid grid-cols-2 items-end gap-2">
        <div>
          <label className="label" htmlFor="target">Целевой вес, кг</label>
          <input id="target" name="target" inputMode="decimal" defaultValue={target} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="target_date">К какой дате</label>
          <input id="target_date" name="target_date" type="date" min={min} defaultValue={date} className="field" />
        </div>
      </div>
      <p className="text-xs text-muted">Дата не обязательна. С датой появится график с контрольными точками.</p>
      <button className="btn !bg-surface !text-accent border border-line !shadow-none" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить цель"}</button>
      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
    </form>
  );
}

export function MeasureForm({ day }: { day: string }) {
  const [state, action, pending] = useActionState<BodyState, FormData>(saveMeasurements, {});
  return (
    <form action={action} className="mt-3 space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {MEASURES.map(([key, label, unit]) => (
          <div key={key}>
            <label className="label" htmlFor={key}>{label}, {unit}</label>
            <input id={key} name={key} inputMode="decimal" className="field" />
          </div>
        ))}
        <div>
          <label className="label" htmlFor="m-day">Дата</label>
          <input id="m-day" name="day" type="date" required defaultValue={day} max={day} className="field" />
        </div>
      </div>
      <p className="text-sm text-muted">
        Заполняйте только то, что измерили. Процент жира можно не вводить: он посчитается сам по талии и шее (женщинам нужны ещё бёдра)
        и росту из профиля. Это оценка по методу ВМС США с погрешностью около 3–4 %, а не измерение.
      </p>
      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-accent">Сохранено</p>}
      <button className="btn" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить замеры"}</button>
    </form>
  );
}

async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function PhotoUpload({ day }: { day: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  function onFile(file: File | undefined) {
    if (!file) return;
    setError("");
    start(async () => {
      try {
        const result = await uploadPhoto(await shrink(file), day);
        if (result.error) setError(result.error);
      } catch {
        setError("Не удалось прочитать фото. Выберите другой файл.");
      }
    });
  }
  return (
    <div className="mt-3">
      <label className={`btn cursor-pointer !bg-surface !text-accent border border-line ${pending ? "pointer-events-none opacity-60" : ""}`}>
        {pending ? "Загружаем…" : "Добавить фото"}
        <input type="file" accept="image/*" className="sr-only" disabled={pending}
          onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {error && <p role="alert" className="mt-2 text-sm text-protein">{error}</p>}
    </div>
  );
}
