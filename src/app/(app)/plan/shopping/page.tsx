import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { shiftDay, today } from "@/lib/dates";
import { ShoppingList } from "./list";

type Row = { servings: number; recipes: { servings: number; recipe_ingredients: { grams: number; foods: { id: number; name: string; category: string | null } | null }[] } | null };
// Соль, специи и чай в список не идут: их покупают не под конкретное меню.
const SKIP = new Set(["Соусы и приправы", "Напитки"]);
const ORDER = ["Мясо и птица", "Рыба и морепродукты", "Яйца", "Молочные продукты", "Овощи", "Фрукты и ягоды", "Крупы и макароны", "Бобовые", "Хлеб и выпечка", "Орехи и семена", "Масла и жиры", "Сладости"];

export default async function ShoppingPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const sp = await searchParams;
  const span = sp.days === "3" ? 3 : sp.days === "all" ? 31 : 7;
  const supabase = await createClient();
  const now = today();
  const { data: plan } = await supabase.from("meal_plans").select("id,start_day,days").order("created_at", { ascending: false }).limit(1).maybeSingle();
  const end = plan ? shiftDay(plan.start_day, plan.days - 1) : null;

  const header = (
    <header className="flex items-center gap-3">
      <Link href="/plan" aria-label="Назад" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
      <h1 className="text-xl font-bold tracking-tight">Список покупок</h1>
    </header>
  );
  if (!plan || end! < now) return <div className="space-y-4">{header}<p className="card text-muted">Сначала составьте рацион — список покупок собирается из него.</p></div>;

  const from = now > plan.start_day ? now : plan.start_day;
  const to = shiftDay(from, span - 1) < end! ? shiftDay(from, span - 1) : end!;
  const { data } = await supabase.from("meal_plan_items")
    .select("servings,recipes(servings,recipe_ingredients(grams,foods(id,name,category)))")
    .eq("plan_id", plan.id).eq("logged", false).gte("day", from).lte("day", to);

  const totals = new Map<number, { id: number; name: string; category: string; grams: number }>();
  for (const row of (data ?? []) as unknown as Row[]) {
    if (!row.recipes) continue;
    const k = Number(row.servings) / row.recipes.servings;
    for (const ing of row.recipes.recipe_ingredients) {
      if (!ing.foods || SKIP.has(ing.foods.category ?? "")) continue;
      const cur = totals.get(ing.foods.id) ?? { id: ing.foods.id, name: ing.foods.name, category: ing.foods.category ?? "Другое", grams: 0 };
      cur.grams += Number(ing.grams) * k;
      totals.set(ing.foods.id, cur);
    }
  }
  const all = [...totals.values()];
  const cats = [...new Set(all.map((i) => i.category))].sort((a, b) => (ORDER.indexOf(a) + 100) % 100 - (ORDER.indexOf(b) + 100) % 100);
  const groups = cats.map((category) => ({ category, items: all.filter((i) => i.category === category).sort((a, b) => a.name.localeCompare(b.name, "ru")) }));
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

  const chip = (on: boolean) => `rounded-full border px-3.5 py-1.5 text-sm font-medium ${on ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface"}`;
  return (
    <div className="space-y-4">
      {header}
      <nav className="flex gap-2" aria-label="Период">
        <Link href="/plan/shopping?days=3" className={chip(span === 3)}>3 дня</Link>
        <Link href="/plan/shopping" className={chip(span === 7)}>Неделя</Link>
        {plan.days > 7 && <Link href="/plan/shopping?days=all" className={chip(span === 31)}>Весь рацион</Link>}
      </nav>
      <p className="text-sm text-muted">
        На {days} дн., начиная с сегодня. Вес указан для сырых продуктов; блюда, уже записанные в дневник, не учитываются. Специи, соль и напитки в список не входят.
      </p>
      {groups.length ? <ShoppingList groups={groups} storageKey={`shopping:${plan.id}:${from}:${span}`} />
        : <p className="card text-muted">На выбранные дни всё уже записано в дневник — покупать нечего.</p>}
    </div>
  );
}
