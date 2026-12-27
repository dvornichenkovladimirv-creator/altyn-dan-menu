"use client";

import { useEffect, useState, useTransition } from "react";
import { MEALS, MEAL_KEYS, fmt, type Meal } from "@/lib/meals";
import { MAX_ROWS, perServing, type DishRow } from "@/lib/my-dish";
import { saveDish, searchFoods } from "../dish-actions";

type Row = DishRow & { key: string; text: string };
const toRow = (r: DishRow, key: string): Row => ({ ...r, key, text: String(r.grams).replace(".", ",") });
const num = (s: string) => { const n = Number(s.replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : 0; };

export function DishEditor(props: { id: number | null; title: string; meal: Meal; servings: number; rows: DishRow[] }) {
  const [title, setTitle] = useState(props.title);
  const [meal, setMeal] = useState<Meal>(props.meal);
  const [servings, setServings] = useState(String(props.servings));
  const [rows, setRows] = useState<Row[]>(props.rows.map((r, i) => toRow(r, `s${i}`)));
  const [q, setQ] = useState("");
  const [found, setFound] = useState<DishRow[] | null>(null);
  const [error, setError] = useState("");
  const [saving, start] = useTransition();

  useEffect(() => {
    let live = true; // ответ на прежний запрос не должен затирать свежий
    const t = setTimeout(async () => {
      const list = q.trim().length < 2 ? null : await searchFoods(q);
      if (live) setFound(list);
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  const clean = rows.map((r) => ({ food_id: r.food_id, name: r.name, grams: num(r.text), kcal: r.kcal, protein: r.protein, fat: r.fat, carbs: r.carbs, fiber: r.fiber, sugar: r.sugar, salt: r.salt }));
  const total = perServing(clean, Math.max(1, num(servings)));

  function add(f: DishRow) {
    if (!rows.some((r) => r.food_id === f.food_id)) setRows([...rows, toRow(f, `f${f.food_id}`)]);
    setQ(""); setFound(null);
  }
  function save() {
    setError("");
    start(async () => {
      const result = await saveDish({ id: props.id, title, meal, servings: num(servings), rows: clean });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <div><label className="label" htmlFor="title">Название</label>
          <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Мой завтрак" className="field" /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label" htmlFor="meal">Приём пищи</label>
            <select id="meal" value={meal} onChange={(e) => setMeal(e.target.value as Meal)} className="field">{MEAL_KEYS.map((m) => <option key={m} value={m}>{MEALS[m]}</option>)}</select></div>
          <div><label className="label" htmlFor="servings">На сколько порций</label>
            <input id="servings" inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value)} className="field" /></div>
        </div>
      </section>

      <section className="card">
        <h2 className="font-semibold">Состав</h2>
        <p className="text-sm text-muted">Вес на всё блюдо, а не на порцию.</p>
        {rows.length > 0 && (
          <ul className="mt-2 divide-y divide-line">
            {rows.map((r) => (
              <li key={r.key} className="flex items-center gap-2 py-2.5">
                <div className="min-w-0 flex-1"><p className="font-medium">{r.name}</p><p className="text-sm text-muted">{fmt((r.kcal * num(r.text)) / 100)} ккал</p></div>
                <input aria-label={`Вес, г: ${r.name}`} inputMode="decimal" value={r.text} onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, text: e.target.value } : x)))} className="field !w-20 !px-2 !py-2 text-center" />
                <span className="text-sm text-muted">г</span>
                <button type="button" aria-label={`Убрать: ${r.name}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))} className="grid size-9 place-items-center rounded-full text-xl text-muted">×</button>
              </li>
            ))}
          </ul>
        )}
        {rows.length < MAX_ROWS && (
          <div className="mt-3">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Добавить продукт" aria-label="Добавить продукт" className="field" />
            {found && (found.length ? (
              <ul className="mt-1 max-h-72 divide-y divide-line overflow-y-auto">
                {found.map((f) => (
                  <li key={f.food_id}><button type="button" onClick={() => add(f)} className="flex w-full items-baseline justify-between gap-3 py-2.5 text-left"><span>{f.name}</span><span className="shrink-0 text-sm text-muted">{fmt(f.kcal)} ккал</span></button></li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-muted">Не нашлось. Сначала добавьте продукт через «+ Добавить» в дневнике — по штрихкоду, из мировой базы или свой.</p>)}
          </div>
        )}
      </section>

      <dl className="card grid grid-cols-4 gap-2 text-center" aria-live="polite">
        {([["Ккал", total.kcal], ["Белки", total.protein], ["Жиры", total.fat], ["Углеводы", total.carbs]] as const).map(([label, v]) => (
          <div key={label}><dd className="text-lg font-semibold">{fmt(v)}</dd><dt className="text-xs text-muted">{label}</dt></div>
        ))}
        <p className="col-span-4 text-xs text-muted">на одну порцию</p>
      </dl>

      {error && <p role="alert" className="text-sm text-protein">{error}</p>}
      <button type="button" className="btn" disabled={saving || rows.length === 0} onClick={save}>{saving ? "Сохраняем…" : "Сохранить блюдо"}</button>
    </div>
  );
}
