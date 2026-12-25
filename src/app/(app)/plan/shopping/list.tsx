"use client";

import { useEffect, useState } from "react";

type Group = { category: string; items: { id: number; name: string; grams: number }[] };

const amount = (g: number) => (g >= 1000 ? `${(g / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} кг` : `${Math.round(g / 5) * 5 || 5} г`);

// Отметки хранятся в телефоне и привязаны к рациону и периоду: новый рацион — чистый список.
export function ShoppingList({ groups, storageKey }: { groups: Group[]; storageKey: string }) {
  const [done, setDone] = useState<Set<number>>(new Set());
  useEffect(() => {
    try { queueMicrotask(() => setDone(new Set(JSON.parse(localStorage.getItem(storageKey) ?? "[]")))); } catch { /* повреждённые данные — начинаем с чистого списка */ }
  }, [storageKey]);
  function toggle(id: number) {
    const next = new Set(done);
    if (next.has(id)) next.delete(id); else next.add(id);
    setDone(next);
    try { localStorage.setItem(storageKey, JSON.stringify([...next])); } catch { /* хранилище недоступно */ }
  }
  const total = groups.reduce((a, g) => a + g.items.length, 0);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted" aria-live="polite">Куплено {done.size} из {total}</p>
      {groups.map((g) => (
        <section key={g.category} className="card">
          <h2 className="font-semibold">{g.category}</h2>
          <ul className="mt-1 divide-y divide-line">
            {g.items.map((i) => (
              <li key={i.id}>
                <label className="flex cursor-pointer items-center gap-3 py-2.5">
                  <input type="checkbox" checked={done.has(i.id)} onChange={() => toggle(i.id)} className="size-5 accent-(--accent)" />
                  <span className={`flex-1 ${done.has(i.id) ? "text-muted line-through" : ""}`}>{i.name}</span>
                  <span className="shrink-0 text-sm text-muted">{amount(i.grams)}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
