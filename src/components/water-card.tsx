"use client";

import type { FormEvent } from "react";
import { today } from "@/lib/dates";
import { fmt } from "@/lib/meals";
import { waterWith } from "@/lib/ops";
import { addOp, useOps } from "@/lib/outbox";

// Вода прибавляется сразу на экране, а на сервер уходит следом — или позже, если сети нет.
export function WaterCard({ day, isToday, ml, goal, children }: { day: string; isToday: boolean; ml: number; goal: number; children: React.ReactNode }) {
  const ops = useOps();
  const water = waterWith(ops, day, ml);
  const glasses = Math.ceil(goal / 250), full = Math.min(glasses, Math.floor(water / 250));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = Number(((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value);
    if (!value) return;
    // День берём по часам телефона: экран мог остаться открытым со вчера.
    if (!addOp({ kind: "water", data: { day: today(), ml: value } })) alert("Телефон не дал сохранить запись: освободите память.");
  }

  return (
    <section className="card rise-2">
      <div className="flex items-center gap-3">
        {children}
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Вода</h2>
          <p className="text-sm text-muted"><b className="text-foreground">{fmt(water / 1000, 2)} л</b> из {fmt(goal / 1000, 2)} л{water >= goal ? " · цель достигнута" : ""}</p>
        </div>
      </div>
      <ol className="mt-3 flex flex-wrap gap-1.5" aria-label={`Выпито стаканов: ${full} из ${glasses}`}>
        {Array.from({ length: glasses }, (_, i) => (
          <li key={i} className={`h-7 w-5 rounded-b-lg rounded-t-sm border-2 ${i < full ? "border-carbs bg-carbs/70" : "border-line"} ${i === full - 1 ? "pop" : ""}`} />
        ))}
      </ol>
      {isToday && (
        <form onSubmit={submit} data-offline data-drink data-clip="water" className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
          <button name="ml" value="250" className="btn !bg-carbs !shadow-none">+ стакан</button>
          <button name="ml" value="500" className="btn !bg-surface !text-carbs border border-line">+ 0,5 л</button>
          <button name="ml" value="-250" aria-label="Убрать стакан" disabled={water === 0} className="rounded-xl border border-line bg-surface px-4 text-lg text-muted disabled:opacity-40">−</button>
        </form>
      )}
      <p className="mt-2 text-xs text-muted">Ориентир — 30 мл на кг веса. Это общее правило, а не медицинская норма.</p>
    </section>
  );
}
