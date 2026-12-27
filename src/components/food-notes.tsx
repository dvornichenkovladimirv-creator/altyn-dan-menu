"use client";

import Link from "next/link";
import { useState } from "react";
import { today } from "@/lib/dates";
import { addNote, dropNote, useFoodNotes, useOnline } from "@/lib/outbox";

// Еда без сети: сохраняем слова на телефоне, а разбираем на калории, когда появится связь.
export function FoodNotes() {
  const online = useOnline(), notes = useFoodNotes();
  const [text, setText] = useState("");
  if (online && !notes.length) return null;
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">{online ? "Записано без сети" : "Записать еду без сети"}</h2>
      {notes.length > 0 && (
        <ul className="divide-y divide-line">
          {notes.map((n) => (
            <li key={n.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">{n.text}</span>
              {online && <Link href={`/add/text?day=${n.day}&meal=snack&text=${encodeURIComponent(n.text)}&note=${n.id}`} className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-on-accent">Разобрать</Link>}
              <button type="button" aria-label={`Удалить заметку: ${n.text}`} onClick={() => dropNote(n.id)} className="grid size-8 shrink-0 place-items-center rounded-full text-xl text-muted">×</button>
            </li>
          ))}
        </ul>
      )}
      {!online && (
        <form data-offline className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (text.trim().length > 1 && addNote(today(), text.trim())) setText(""); }}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={1000} aria-label="Что вы съели" placeholder="Обед: плов 300 г, салат, чай" className="field resize-none" />
          <button className="btn" disabled={text.trim().length < 2}>Сохранить на телефоне</button>
          <p className="text-xs text-muted">Когда появится сеть, нажмёте «Разобрать» — посчитаются калории и БЖУ.</p>
        </form>
      )}
    </section>
  );
}
