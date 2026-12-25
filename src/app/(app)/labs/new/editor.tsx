"use client";

import { useState, useTransition } from "react";
import { recognizeReport, saveReport } from "../actions";
import type { LabRow } from "@/lib/lab-vision";

type Row = LabRow & { key: number };
const empty = (key: number): Row => ({ key, name: "", value: "", unit: "", ref_low: "", ref_high: "", ref_text: "" });

const MESSAGES: Record<string, string> = {
  not_report: "Не удалось найти на файле показатели анализов. Снимите бланк целиком, ровно и при хорошем свете — или внесите данные вручную.",
  not_configured: "Распознавание ещё не подключено: в настройках сайта нет ключа Claude API. Данные можно внести вручную.",
  busy: "Сервис распознавания сейчас перегружен. Попробуйте через минуту или внесите данные вручную.",
  failed: "Не получилось распознать файл. Попробуйте ещё раз или внесите данные вручную.",
};

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Фото уменьшаем до 2000 px по длинной стороне: мелкий текст бланка должен остаться читаемым.
async function prepare(file: File): Promise<string | null> {
  if (file.type === "application/pdf") return file.size <= 2_800_000 ? readAsDataUrl(file) : null;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function LabEditor({ today }: { today: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [day, setDay] = useState(today);
  const [lab, setLab] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [recognized, setRecognized] = useState(false);
  const [recognizing, startRecognize] = useTransition();
  const [saving, startSave] = useTransition();

  function onFile(file: File | undefined) {
    if (!file) return;
    setMessage("");
    startRecognize(async () => {
      let dataUrl: string | null;
      try { dataUrl = await prepare(file); } catch { setMessage("Не удалось прочитать файл. Выберите фото или PDF."); return; }
      if (!dataUrl) { setMessage("PDF больше 2,8 МБ. Сфотографируйте страницы по одной или внесите данные вручную."); return; }
      const result = await recognizeReport(dataUrl);
      if (result.status === "ok") {
        setRows(result.rows.map((r, key) => ({ ...r, key })));
        if (result.date && result.date <= today) setDay(result.date);
        setLab(result.lab_name);
        setRecognized(true);
      } else {
        setMessage(MESSAGES[result.status]);
      }
    });
  }

  const update = (key: number, field: keyof LabRow, value: string) => setRows((rows ?? []).map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const filled = (rows ?? []).filter((r) => r.name.trim() || r.value.trim());

  function save() {
    startSave(async () => {
      const result = await saveReport({ day, lab_name: lab, note, rows: filled.map(({ name, value, unit, ref_low, ref_high, ref_text }) => ({ name, value, unit, ref_low, ref_high, ref_text })) });
      if (result?.error) setMessage(result.error);
    });
  }

  return (
    <div className="space-y-4">
      {!rows && (
        <>
          <label className={`btn cursor-pointer ${recognizing ? "pointer-events-none opacity-60" : ""}`}>
            {recognizing ? "Распознаём бланк…" : "Загрузить фото или PDF бланка"}
            <input type="file" accept="image/*,application/pdf" className="sr-only" disabled={recognizing}
              onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <button type="button" className="btn !bg-surface !text-accent border border-line" disabled={recognizing}
            onClick={() => { setRows([empty(0), empty(1), empty(2)]); setMessage(""); }}>Внести вручную</button>
          <p className="text-sm text-muted">
            Файл отправляется на распознавание в сервис Claude и в приложении не хранится — сохраняются только показатели.
            Перед отправкой закройте или обрежьте на фото ФИО и адрес, если не хотите их передавать.
          </p>
        </>
      )}

      {message && <p role="alert" className="card text-sm">{message}</p>}

      {rows && (
        <>
          {recognized && (
            <p className="rounded-xl bg-accent-soft p-3 text-sm">
              Распознано показателей: {rows.length}. Сверьте каждую строку с бланком: ошибка в одной цифре меняет смысл результата.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label" htmlFor="l-day">Дата анализа</label><input id="l-day" type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} className="field" /></div>
            <div><label className="label" htmlFor="l-lab">Лаборатория</label><input id="l-lab" value={lab} maxLength={120} onChange={(e) => setLab(e.target.value)} className="field" /></div>
          </div>

          <ul className="space-y-3">
            {rows.map((r, i) => (
              <li key={r.key} className="card space-y-2">
                <div className="flex items-center gap-2">
                  <input aria-label={`Показатель ${i + 1}`} placeholder="Показатель, например Гемоглобин" value={r.name} maxLength={120}
                    onChange={(e) => update(r.key, "name", e.target.value)} className="field !py-2 font-medium" />
                  <button type="button" aria-label={`Убрать строку ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
                    className="grid size-9 shrink-0 place-items-center rounded-full text-xl text-muted">×</button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input aria-label={`Результат ${i + 1}`} placeholder="Результат" value={r.value} onChange={(e) => update(r.key, "value", e.target.value)} className="field !py-2" />
                  <input aria-label={`Единицы ${i + 1}`} placeholder="Ед. изм." value={r.unit} onChange={(e) => update(r.key, "unit", e.target.value)} className="field !py-2" />
                  <input aria-label={`Референс от ${i + 1}`} placeholder="Референс от" inputMode="decimal" value={r.ref_low} onChange={(e) => update(r.key, "ref_low", e.target.value)} className="field !py-2" />
                  <input aria-label={`Референс до ${i + 1}`} placeholder="Референс до" inputMode="decimal" value={r.ref_high} onChange={(e) => update(r.key, "ref_high", e.target.value)} className="field !py-2" />
                </div>
                {r.ref_text && <p className="text-xs text-muted">На бланке: {r.ref_text}</p>}
              </li>
            ))}
          </ul>

          <button type="button" className="btn !bg-surface !text-accent border border-line"
            onClick={() => setRows([...rows, empty(Math.max(-1, ...rows.map((r) => r.key)) + 1)])}>+ Добавить показатель</button>
          <div><label className="label" htmlFor="l-note">Заметка</label><textarea id="l-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="field" placeholder="Например: натощак, плановая сдача" /></div>
          <button type="button" className="btn" disabled={saving || filled.length === 0} onClick={save}>{saving ? "Сохраняем…" : `Сохранить (${filled.length})`}</button>
        </>
      )}
    </div>
  );
}
