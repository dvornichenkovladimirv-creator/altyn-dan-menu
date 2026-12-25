// Шапка раздела с иллюстрацией. Картинки лежат в public/art.
export function Hero({ art, title, subtitle }: { art: "body" | "sport" | "food" | "labs" | "water" | "habits"; title: string; subtitle?: string }) {
  return (
    <header className="rise flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/art/${art}.webp`} alt="" width={72} height={72} className="art size-18 shrink-0 rounded-2xl" />
      <div className="min-w-0">
        <h1 className="neon-text text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
    </header>
  );
}
