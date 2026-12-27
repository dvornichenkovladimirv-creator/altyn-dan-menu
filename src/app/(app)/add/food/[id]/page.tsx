import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isDay, today } from "@/lib/dates";
import { extrasOf } from "@/lib/extras";
import { fmt, isMeal } from "@/lib/meals";
import { FoodForm } from "./form";

export default async function FoodPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ meal?: string; day?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const day = isDay(sp.day) ? sp.day : today();
  const meal = isMeal(sp.meal) ? sp.meal : "snack";

  const supabase = await createClient();
  const { data: food } = await supabase.from("foods")
    .select("id,name,category,kcal,protein,fat,carbs,fiber,sugar,salt,source,owner_id").eq("id", Number(id) || 0).maybeSingle();
  if (!food) notFound();

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-3">
        <Link href={`/add?day=${day}&meal=${meal}`} aria-label="Назад" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight">{food.name}</h1>
          <p className="text-sm text-muted">
            {fmt(Number(food.kcal))} ккал на 100 г · {food.source === "off" ? "источник: Open Food Facts" : food.owner_id ? "мой продукт" : "источник: USDA FoodData Central"}
          </p>
        </div>
      </header>
      <FoodForm foodId={food.id} day={day} meal={meal}
        per100={{ kcal: Number(food.kcal), protein: Number(food.protein), fat: Number(food.fat), carbs: Number(food.carbs) }} extras={extrasOf(food)} />
    </div>
  );
}
