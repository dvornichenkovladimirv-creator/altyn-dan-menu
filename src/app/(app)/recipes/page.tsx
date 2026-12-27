import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { isMeal, type Meal } from "@/lib/meals";
import { nutritionFor } from "@/lib/recipes";
import { RecipeGrid, type Card } from "./grid";
import { FoodTabs } from "./tabs";
import { Hero } from "@/components/hero";

type Row = {
  id: number; title: string; meal: Meal; cook_minutes: number | null; photo_path: string | null; owner_id: string | null;
};

export default async function RecipesPage({ searchParams }: { searchParams: Promise<{ meal?: string }> }) {
  const sp = await searchParams;
  const meal = isMeal(sp.meal) ? sp.meal : null;

  const supabase = await createClient();
  const { profile } = await getProfile();
  const { data } = await supabase.from("recipes").select("id,title,meal,cook_minutes,photo_path,owner_id").order("id");
  const found = (data ?? []) as Row[];
  const nutrition = await nutritionFor(supabase, found.map((r) => r.id));
  const cards: Card[] = found.flatMap((r) => {
    const n = nutrition.get(r.id);
    if (!n || (profile?.halal && !n.halal)) return [];
    return [{ id: r.id, title: r.title, meal: r.meal, cook_minutes: r.cook_minutes, photo_path: r.photo_path, own: r.owner_id != null, kcal: Number(n.kcal), protein: Number(n.protein), fat: Number(n.fat), carbs: Number(n.carbs) }];
  });

  return (
    <div className="space-y-4">
      <Hero art="food" title="Питание" subtitle="Каталог блюд и рацион" />
      <FoodTabs active="recipes" />
      <Link href="/recipes/edit" className="btn !bg-surface !text-accent border border-line !shadow-none">+ Создать своё блюдо</Link>
      <RecipeGrid cards={cards} initial={meal} />
    </div>
  );
}
