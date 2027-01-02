import Link from "next/link";

// Переключатель внутри раздела «Тело»: вес и замеры, анализы или витамины.
export function BodyTabs({ active }: { active: "body" | "labs" | "vitamins" }) {
  const cls = (on: boolean) => `flex-1 rounded-lg py-2 text-center text-sm font-semibold ${on ? "bg-surface shadow-sm" : "text-muted"}`;
  return (
    <nav className="flex rounded-xl bg-line/70 p-1" aria-label="Раздел тела">
      <Link href="/body" className={cls(active === "body")} aria-current={active === "body" ? "page" : undefined}>Вес и замеры</Link>
      <Link href="/labs" className={cls(active === "labs")} aria-current={active === "labs" ? "page" : undefined}>Анализы</Link>
      <Link href="/vitamins" className={cls(active === "vitamins")} aria-current={active === "vitamins" ? "page" : undefined}>Витамины</Link>
    </nav>
  );
}
