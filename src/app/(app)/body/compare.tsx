"use client";

import { useState } from "react";

export type Shot = { id: number; day: string; label: string; url: string; kg: string | null };

// «До и после»: два фото одно поверх другого, граница двигается ползунком.
export function Compare({ shots }: { shots: Shot[] }) {
  const [before, setBefore] = useState(shots[shots.length - 1].id);
  const [after, setAfter] = useState(shots[0].id);
  const [at, setAt] = useState(50);
  const a = shots.find((s) => s.id === before) ?? shots[shots.length - 1], b = shots.find((s) => s.id === after) ?? shots[0];
  const pick = (id: string, label: string, value: number, set: (v: number) => void) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => set(Number(e.target.value))} className="field">{shots.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
    </div>
  );
  const tag = "absolute top-2 rounded-lg bg-black/60 px-2 py-1 text-xs font-medium text-white";
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">До и после</h2>
      <div className="grid grid-cols-2 gap-2">{pick("shot-a", "До", before, setBefore)}{pick("shot-b", "После", after, setAfter)}</div>
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-line">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={b.url} alt={`После: ${b.label}`} draggable={false} className="absolute inset-0 size-full object-cover" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={a.url} alt={`До: ${a.label}`} draggable={false} className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
        <span className={`${tag} left-2`}>{a.kg ?? a.label}</span>
        <span className={`${tag} right-2`}>{b.kg ?? b.label}</span>
        <span aria-hidden className="absolute inset-y-0 w-0.5 bg-accent" style={{ left: `${at}%` }}>
          <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-accent font-bold text-on-accent">↔</span>
        </span>
        <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="Граница между фото" className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
      </div>
      <p className="text-xs text-muted">Ведите пальцем по фото влево и вправо.</p>
    </section>
  );
}
