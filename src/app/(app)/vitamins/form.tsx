"use client";

import { useActionState, useState } from "react";
import { PRESETS, SLOTS, SLOT_KEYS, type Slot } from "@/lib/supplements";
import { createSupplement, type SupplementState } from "./actions";

export function SupplementForm() {
  const [title, setTitle] = useState(""), [slot, setSlot] = useState<Slot>("morning"), [dose, setDose] = useState("");
  const [state, action, pending] = useActionState<SupplementState, FormData>(async (prev, data) => {
    const r = await createSupplement(prev, data);
    if (!r.error) { setTitle(""); setDose(""); }
    return r;
  }, {});
  const preset = PRESETS.find((p) => p.title.toLowerCase() === title.trim().toLowerCase());
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">Добавить</h2>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.title} type="button" onClick={() => { setTitle(p.title); setSlot(p.slot); }} className="rounded-full border border-line bg-surface px-3.5 py-2 text-sm font-medium">{p.title}</button>
        ))}
      </div>
      <input name="title" required minLength={2} maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Название" aria-label="Название" className="field" />
      {preset && <p className="text-sm">{preset.how} <span className="text-muted">{preset.limit}</span></p>}
      <input name="dose" maxLength={60} value={dose} onChange={(e) => setDose(e.target.value)} placeholder="Доза с банки, например: 1 капсула" aria-label="Доза" className="field" />
      <fieldset className="grid grid-cols-3 gap-2">
        <legend className="sr-only">Время приёма</legend>
        {SLOT_KEYS.map((k) => (
          <label key={k} className="rounded-xl border border-line bg-surface p-3 text-center font-medium has-checked:border-accent has-checked:bg-accent-soft">
            <input type="radio" name="slot" value={k} checked={slot === k} onChange={() => setSlot(k)} className="sr-only" />{SLOTS[k]}
          </label>
        ))}
      </fieldset>
      {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Сохраняем…" : "Добавить в список"}</button>
    </form>
  );
}
