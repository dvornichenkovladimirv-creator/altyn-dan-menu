import { createClient } from "@/lib/supabase/server";
import { shiftDay, today } from "@/lib/dates";

export { amount } from "./amount";

type Row = { servings: number; recipes: { servings: number; recipe_ingredients: { grams: number; foods: { id: number; name: string; category: string | null } | null }[] } | null };
// Соль, специи и чай в список не идут: их покупают не под конкретное меню.
const SKIP = new Set(["Соусы и приправы", "Напитки"]);
const ORDER = ["Мясо и птица", "Рыба и морепродукты", "Яйца", "Молочные продукты", "Овощи", "Фрукты и ягоды", "Крупы и макароны", "Бобовые", "Хлеб и выпечка", "Орехи и семена", "Масла и жиры", "Сладости"];

export type ShoppingGroup = { category: string; items: { id: number; name: string; grams: number }[] };
export type Shopping = { planId: number; planDays: number; from: string; days: number; span: number; groups: ShoppingGroup[] } | null;

export const spanOf = (v: string | undefined) => (v === "3" ? 3 : v === "all" ? 31 : 7);

// Список покупок по действующему рациону на span дней, начиная с сегодня. null — рациона нет.
export async function loadShopping(span: number): Promise<Shopping> {
  const supabase = await createClient();
  const now = today();
  const { data: plan } = await supabase.from("meal_plans").select("id,start_day,days").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!plan) return null;
  const end = shiftDay(plan.start_day, plan.days - 1);
  if (end < now) return null;

  const from = now > plan.start_day ? now : plan.start_day;
  const to = shiftDay(from, span - 1) < end ? shiftDay(from, span - 1) : end;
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
  return { planId: plan.id, planDays: plan.days, from, days: Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1, span, groups };
}
