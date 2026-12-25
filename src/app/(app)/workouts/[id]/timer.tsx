"use client";

import { useEffect, useRef, useState } from "react";

const deadlineIn = (seconds: number) => Date.now() + seconds * 1000;
const secondsUntil = (deadline: number) => Math.max(0, Math.round((deadline - Date.now()) / 1000));

// Таймер отдыха. Считает по реальному времени, поэтому не сбивается, если экран гас.
export function RestTimer({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState<number | null>(null);
  const endRef = useRef(0);

  useEffect(() => {
    if (left == null || left <= 0) return;
    const t = setInterval(() => {
      const rest = secondsUntil(endRef.current);
      setLeft(rest);
      if (rest === 0 && "vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
    }, 250);
    return () => clearInterval(t);
  }, [left]);

  const start = (s: number) => { endRef.current = deadlineIn(s); setLeft(s); };
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const running = left != null && left > 0;

  return (
    <section className="card flex items-center justify-between gap-3" aria-live="polite">
      <div>
        <h2 className="font-semibold">Отдых</h2>
        <p className={`text-2xl font-bold tabular-nums tracking-tight ${running ? "neon-text text-accent" : ""}`}>
          {left == null ? mmss(seconds) : left === 0 ? "Готово" : mmss(left)}
        </p>
      </div>
      <div className="flex gap-2">
        {running ? (
          <button type="button" onClick={() => setLeft(null)} className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold">Стоп</button>
        ) : (
          <>
            {[60, 90, 120].filter((s) => s !== seconds).slice(0, 2).map((s) => (
              <button key={s} type="button" onClick={() => start(s)} className="rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-medium">{mmss(s)}</button>
            ))}
            <button type="button" onClick={() => start(seconds)} className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent">Старт</button>
          </>
        )}
      </div>
    </section>
  );
}
