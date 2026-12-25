import Link from "next/link";

// Переключатель внутри раздела «Питание»: каталог блюд и рацион.
export function FoodTabs({ active }: { active: "recipes" | "plan" }) {
  const cls = (on: boolean) => `flex-1 rounded-lg py-2 text-center text-sm font-semibold ${on ? "bg-surface shadow-sm" : "text-muted"}`;
  return (
    <nav className="flex rounded-xl bg-line/70 p-1" aria-label="Раздел питания">
      <Link href="/recipes" className={cls(active === "recipes")} aria-current={active === "recipes" ? "page" : undefined}>Блюда</Link>
      <Link href="/plan" className={cls(active === "plan")} aria-current={active === "plan" ? "page" : undefined}>Рацион</Link>
    </nav>
  );
}
