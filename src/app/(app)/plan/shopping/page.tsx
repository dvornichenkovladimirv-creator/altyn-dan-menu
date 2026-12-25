import Link from "next/link";
import { ShoppingList } from "./list";
import { TodoistButton } from "./todoist";
import { loadShopping, spanOf } from "./data";

export default async function ShoppingPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const sp = await searchParams;
  const span = spanOf(sp.days);
  const list = await loadShopping(span);

  const header = (
    <header className="flex items-center gap-3">
      <Link href="/plan" aria-label="Назад" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
      <h1 className="text-xl font-bold tracking-tight">Список покупок</h1>
    </header>
  );
  if (!list) return <div className="space-y-4">{header}<p className="card text-muted">Сначала составьте рацион — список покупок собирается из него.</p></div>;

  const chip = (on: boolean) => `rounded-full border px-3.5 py-1.5 text-sm font-medium ${on ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface"}`;
  return (
    <div className="space-y-4">
      {header}
      <nav className="flex gap-2" aria-label="Период">
        <Link href="/plan/shopping?days=3" className={chip(span === 3)}>3 дня</Link>
        <Link href="/plan/shopping" className={chip(span === 7)}>Неделя</Link>
        {list.planDays > 7 && <Link href="/plan/shopping?days=all" className={chip(span === 31)}>Весь рацион</Link>}
      </nav>
      <p className="text-sm text-muted">
        На {list.days} дн., начиная с сегодня. Вес указан для сырых продуктов; блюда, уже записанные в дневник, не учитываются. Специи, соль и напитки в список не входят.
      </p>
      {list.groups.length ? (
        <>
          <ShoppingList groups={list.groups} storageKey={`shopping:${list.planId}:${list.from}:${span}`} />
          <TodoistButton span={sp.days ?? ""} />
        </>
      ) : <p className="card text-muted">На выбранные дни всё уже записано в дневник — покупать нечего.</p>}
    </div>
  );
}
