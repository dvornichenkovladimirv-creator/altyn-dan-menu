"use client";

import { useActionState, useState, useTransition } from "react";
import { fmt } from "@/lib/meals";
import { findByBarcode, type BarcodeState } from "./barcode/actions";
import { searchWorld, type WorldResult } from "./world-actions";

// Поиск в мировой базе запускается кнопкой, а не на каждую букву: база бесплатная и медленная.
// Выбранный товар сохраняется так же, как найденный по штрихкоду, и дальше находится обычным поиском.
export function WorldSearch({ q, day, meal }: { q: string; day: string; meal: string }) {
  const [result, setResult] = useState<WorldResult | null>(null);
  const [searching, start] = useTransition();
  const [state, pick, picking] = useActionState<BarcodeState, FormData>(findByBarcode, {});

  return (
    <section>
      <button type="button" disabled={searching} onClick={() => start(async () => setResult(await searchWorld(q)))}
        className="btn !bg-surface !text-accent border border-line !shadow-none">
        {searching ? "Ищем в мировой базе…" : `Искать «${q}» среди магазинных товаров`}
      </button>
      {result && "error" in result && <p role="alert" className="mt-2 text-sm text-protein">{result.error}</p>}
      {state.error && <p role="alert" className="mt-2 text-sm text-protein">{state.error}</p>}
      {result && "hits" in result && (
        result.hits.length ? (
          <form action={pick} className="mt-3">
            <h2 className="label">Мировая база товаров</h2>
            <input type="hidden" name="day" value={day} /><input type="hidden" name="meal" value={meal} />
            <ul className="card divide-y divide-line !py-1">
              {result.hits.map((h) => (
                <li key={h.code}>
                  <button name="code" value={h.code} disabled={picking} className="block w-full py-3 text-left disabled:opacity-60">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{h.name}</span>
                      <span className="shrink-0 text-sm text-muted">{fmt(h.kcal)} ккал</span>
                    </span>
                    <span className="text-sm text-muted">на 100 г · Б {fmt(h.protein, 1)} · Ж {fmt(h.fat, 1)} · У {fmt(h.carbs, 1)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">
              Данные Open Food Facts вносят добровольцы — сверьте калории с упаковкой.{result.hidden > 0 ? ` Скрыто по настройке «халяль»: ${result.hidden}.` : ""}
            </p>
          </form>
        ) : <p className="mt-2 text-sm text-muted">{result.hidden > 0 ? `Всё найденное (${result.hidden}) скрыто по настройке «халяль».` : "В мировой базе ничего подходящего нет."}</p>
      )}
    </section>
  );
}
