import { photoUrl } from "@/lib/photo";
import type { Meal } from "@/lib/meals";

const TINT: Record<Meal, string> = {
  breakfast: "from-amber-200 to-orange-300",
  lunch: "from-emerald-200 to-teal-400",
  dinner: "from-sky-200 to-indigo-400",
  snack: "from-rose-200 to-fuchsia-300",
};

// Обложка карточки: фото, а пока его нет — цветная заглушка с первой буквой.
export function Cover({ path, title, meal, className }: { path: string | null; title: string; meal: Meal; className: string }) {
  const url = photoUrl(path);
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={title} loading="lazy" className={`${className} object-cover`} />;
  }
  return (
    <div aria-hidden className={`${className} grid place-items-center bg-gradient-to-br ${TINT[meal]}`}>
      <span className="text-5xl font-bold text-white/80">{title.charAt(0)}</span>
    </div>
  );
}
