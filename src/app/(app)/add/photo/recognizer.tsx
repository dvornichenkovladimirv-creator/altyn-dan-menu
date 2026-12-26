"use client";

import { useState, useTransition } from "react";
import { recognizePhoto, savePhotoItems } from "./actions";
import type { PhotoItem } from "@/lib/vision";
import { MEALS, MEAL_KEYS, fmt, type Meal } from "@/lib/meals";

type Row = PhotoItem & { key: number; gramsText: string };

const MESSAGES: Record<string, string> = {
  not_food: "На фото не удалось распознать еду. Снимите тарелку ближе и при хорошем свете.",
  not_configured: "Распознавание по фото ещё не подключено: в настройках сайта нет ключа Claude API.",
  busy: "Сервис распознавания сейчас перегружен. Попробуйте через минуту.",
  failed: "Не получилось распознать фото. Попробуйте ещё раз или добавьте еду поиском.",
};

// Уменьшаем фото до отправки: так быстрее по мобильной сети и дешевле в распознавании.
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function Recognizer({ day, meal: initialMeal }: { day: string; meal: Meal }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [fix, setFix] = useState("");
  const [recognizing, startRecognize] = useTransition();
  const [saving, startSave] = useTransition();

  function onFile(file: File | undefined) {
    if (!file) return;
    setRows(null); setMessage(""); setNote("");
    startRecognize(async () => {
      let dataUrl: string;
      try {
        dataUrl = await shrink(file);
      } catch {
        setMessage("Не удалось прочитать фото. Выберите другой файл.");
        return;
      }
      setPreview(dataUrl);
      const result = await recognizePhoto(dataUrl);
      if (result.status === "ok") {
        setRows(result.items.map((i, key) => ({ ...i, key, gramsText: String(i.grams) })));
        setNote(result.note);
      } else {
        setMessage(MESSAGES[result.status]);
      }
    });
  }

  // Поправка словами: отправляем фото, текущий список и текст, получаем список заново.
  function correct() {
    if (!rows || !preview || fix.trim().length < 2) return;
    setMessage("");
    startRecognize(async () => {
      const result = await recognizePhoto(preview, {
        text: fix,
        previous: rows.filter((r) => grams(r) > 0).map((r) => ({ name: r.name, grams: grams(r), kcal: r.kcal, protein: r.protein, fat: r.fat, carbs: r.carbs })),
      });
      if (result.status === "ok") {
        setRows(result.items.map((i, key) => ({ ...i, key, gramsText: String(i.grams) })));
        setNote(result.note);
        setFix("");
      } else {
        setMessage(result.status === "not_food" || result.status === "failed" ? "Не получилось применить поправку. Сформулируйте иначе или поправьте вес вручную." : MESSAGES[result.status]);
      }
    });
  }

  const grams = (r: Row) => { const g = Number(r.gramsText.replace(",", ".")); return g > 0 ? g : 0; };
  const total = (k: "kcal" | "protein" | "fat" | "carbs") => (rows ?? []).reduce((a, r) => a + (r[k] * grams(r)) / 100, 0);

  function save() {
    if (!rows) return;
    startSave(async () => {
      const result = await savePhotoItems({
        day, meal,
        items: rows.map((r) => ({ name: r.name, grams: grams(r), kcal: r.kcal, protein: r.protein, fat: r.fat, carbs: r.carbs })),
      });
      if (result?.error) setMessage(result.error);
    });
  }

  return (
    <div className="space-y-4">
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Фото еды" className="aspect-[4/3] w-full rounded-2xl object-cover" />
      )}

      <label className={`btn cursor-pointer ${rows ? "!bg-surface !text-accent border border-line" : ""} ${recognizing ? "pointer-events-none opacity-60" : ""}`}>
        {recognizing ? "Распознаём…" : preview ? "Сделать другое фото" : "Сфотографировать еду"}
        <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={recognizing}
          onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </label>

      {!preview && !recognizing && (
        <p className="text-sm text-muted">
          Снимите тарелку целиком сверху. Приложение предложит состав и вес — проверьте и поправьте перед сохранением.
          Фото отправляется на распознавание в сервис Claude и в приложении не хранится.
        </p>
      )}

      {message && <p role="alert" className="card text-sm">{message}</p>}

      {rows && rows.length > 0 && (
        <>
          <section className="card">
            <h2 className="font-semibold">Что на фото</h2>
            <p className="text-sm text-muted">Это оценка. Поправьте вес, уберите лишнее или опишите ошибку словами ниже.</p>
            <ul className="mt-2 divide-y divide-line">
              {rows.map((r) => (
                <li key={r.key} className="flex items-center gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{r.name}</p>
                    <p className="text-sm text-muted">{fmt((r.kcal * grams(r)) / 100)} ккал · {fmt(r.kcal)} на 100 г</p>
                  </div>
                  <input aria-label={`Вес, г: ${r.name}`} inputMode="decimal" value={r.gramsText}
                    onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, gramsText: e.target.value } : x)))}
                    className="field !w-20 !px-2 !py-2 text-center" />
                  <span className="text-sm text-muted">г</span>
                  <button type="button" aria-label={`Убрать: ${r.name}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
                    className="grid size-9 place-items-center rounded-full text-xl text-muted">×</button>
                </li>
              ))}
            </ul>
            {note && <p className="mt-2 rounded-xl bg-accent-soft p-3 text-sm">{note}</p>}
            <div className="mt-3 border-t border-line pt-3">
              <label className="label" htmlFor="fix">Что-то не так? Напишите своими словами</label>
              <div className="flex gap-2">
                <input id="fix" value={fix} onChange={(e) => setFix(e.target.value)} maxLength={300} disabled={recognizing}
                  placeholder="Не сметана, а майонез" className="field !py-2.5"
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); correct(); } }} />
                <button type="button" onClick={correct} disabled={recognizing || fix.trim().length < 2}
                  className="shrink-0 rounded-xl border border-line bg-surface px-4 font-semibold text-accent disabled:opacity-50">
                  {recognizing ? "…" : "Исправить"}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-muted">Можно заменить, добавить или убрать: «добавь два куска хлеба», «без мяса», «это не рис, а булгур».</p>
            </div>
          </section>

          <dl className="card grid grid-cols-4 gap-2 text-center" aria-live="polite">
            {([["Ккал", "kcal"], ["Белки", "protein"], ["Жиры", "fat"], ["Углеводы", "carbs"]] as const).map(([label, k]) => (
              <div key={k}>
                <dd className="text-lg font-semibold">{fmt(total(k))}</dd>
                <dt className="text-xs text-muted">{label}</dt>
              </div>
            ))}
          </dl>

          <fieldset>
            <legend className="label">Приём пищи</legend>
            <div className="grid grid-cols-4 gap-2">
              {MEAL_KEYS.map((m) => (
                <button key={m} type="button" onClick={() => setMeal(m)} aria-pressed={m === meal}
                  className={`rounded-xl border py-2.5 text-sm font-medium ${m === meal ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}>
                  {MEALS[m]}
                </button>
              ))}
            </div>
          </fieldset>

          <button type="button" className="btn" disabled={saving} onClick={save}>
            {saving ? "Сохраняем…" : "Добавить в дневник"}
          </button>
        </>
      )}
      {rows && rows.length === 0 && <p className="card text-sm text-muted">Все позиции убраны. Сделайте другое фото или добавьте еду поиском.</p>}
    </div>
  );
}
