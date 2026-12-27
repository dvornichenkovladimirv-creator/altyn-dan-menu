"use client";

import { useEffect, useRef, useState } from "react";

type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start: () => void; stop: () => void;
};
type Ctor = new () => Recognition;

// Поле описания еды с диктовкой. Диктовка — встроенная в браузер, есть не везде: без неё остаётся ввод текстом.
export function TextInput({ busy, again, initial = "", onSubmit }: { busy: boolean; again: boolean; initial?: string; onSubmit: (text: string) => void }) {
  const [text, setText] = useState(initial);
  const [canDictate, setCanDictate] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const rec = useRef<Recognition | null>(null);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
    queueMicrotask(() => setCanDictate(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition)));
    return () => rec.current?.stop();
  }, []);

  function dictate() {
    if (listening) { rec.current?.stop(); return; }
    const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
    const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Speech) return;
    const r = new Speech();
    const before = text.trim();
    r.lang = "ru-RU"; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => {
      const said = Array.from(e.results).map((x) => x[0].transcript).join(" ").trim();
      setText([before, said].filter(Boolean).join(", ").slice(0, 1000));
    };
    r.onerror = (e) => setError(e.error === "not-allowed" ? "Нет доступа к микрофону. Разрешите его в настройках браузера." : e.error === "no-speech" ? "Ничего не расслышал. Попробуйте ещё раз." : "Диктовка не сработала. Напишите текстом.");
    r.onend = () => setListening(false);
    rec.current = r;
    setError(""); setListening(true);
    try { r.start(); } catch { setListening(false); }
  }

  const ready = text.trim().length >= 2 && !busy && !listening;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ready) onSubmit(text.trim()); }}>
      <div>
        <label className="label" htmlFor="described">Что вы съели</label>
        <textarea id="described" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1000} disabled={busy}
          placeholder="Два яйца, кофе с молоком, бутерброд с сыром" className="field resize-none" />
      </div>
      {error && <p role="alert" className="text-sm text-protein">{error}</p>}
      <div className={canDictate ? "grid grid-cols-2 gap-2" : ""}>
        {canDictate && (
          <button type="button" onClick={dictate} disabled={busy} aria-pressed={listening}
            className={`btn !bg-surface !text-accent border !shadow-none ${listening ? "border-accent" : "border-line"}`}>
            {listening ? "Слушаю… Стоп" : "Надиктовать"}
          </button>
        )}
        <button className="btn" disabled={!ready}>{busy ? "Разбираю…" : again ? "Разобрать заново" : "Разобрать"}</button>
      </div>
      {!again && <p className="text-sm text-muted">Называйте количество, если знаете: «200 грамм гречки», «две ложки сметаны». Если не назовёте — возьму обычную порцию, её можно поправить перед записью.</p>}
    </form>
  );
}
