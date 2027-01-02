"use client";

import { useActionState, useState, useTransition } from "react";
import { photoToDataUrl } from "@/lib/read-photo";
import { PRESETS, SLOTS, SLOT_KEYS, type Slot } from "@/lib/supplements";
import { createSupplement, readJar, type SupplementState } from "./actions";

const MESSAGES: Record<string, string> = {
  not_supplement: "Не вижу на фото этикетку. Снимите банку ближе, чтобы название и состав читались, — или введите вручную.",
  not_configured: "Распознавание не подключено. Введите название и дозу вручную.",
  busy: "Сервис распознавания перегружен. Попробуйте через минуту или введите вручную.",
  failed: "Не получилось прочитать фото. Попробуйте ещё раз или введите вручную.",
};

export function SupplementForm() {
  const [title, setTitle] = useState(""), [slot, setSlot] = useState<Slot>("morning"), [dose, setDose] = useState(""), [message, setMessage] = useState("");
  const [reading, startRead] = useTransition();
  const [state, action, pending] = useActionState<SupplementState, FormData>(async (prev, data) => {
    const r = await createSupplement(prev, data);
    if (!r.error) { setTitle(""); setDose(""); setMessage(""); }
    return r;
  }, {});
  const preset = PRESETS.find((p) => title.trim().toLowerCase().startsWith(p.title.toLowerCase()));

  function onPhoto(file: File | undefined) {
    if (!file) return;
    setMessage("");
    startRead(async () => {
      try {
        const r = await readJar(await photoToDataUrl(file));
        if (r.status !== "ok") return setMessage(MESSAGES[r.status]);
        setTitle(r.title); setDose(r.dose);
        setSlot(r.slot ?? PRESETS.find((p) => r.title.toLowerCase().startsWith(p.title.toLowerCase()))?.slot ?? "morning");
        setMessage(`Сверьте с банкой и добавьте в список. ${r.note}`.trim());
      } catch { setMessage(MESSAGES.failed); }
    });
  }

  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">Добавить</h2>
      <label className={`btn cursor-pointer !bg-surface !text-accent border border-accent !shadow-none ${reading ? "pointer-events-none opacity-60" : ""}`}>
        {reading ? "Читаем этикетку…" : "Сфотографировать банку"}
        <input type="file" accept="image/*" className="sr-only" disabled={reading} onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {message && <p role="status" className="text-sm">{message}</p>}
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
