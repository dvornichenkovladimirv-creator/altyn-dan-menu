// Шапка раздела с иллюстрацией. Картинки лежат в public/art.
export function Hero({ art, title, subtitle }: { art: "body" | "sport" | "food" | "labs" | "water" | "habits"; title: string; subtitle?: string }) {
  return (
    <header className="rise flex items-center gap-3">
      <Art name={art} className="size-18 rounded-2xl" size={72} />
      <div className="min-w-0">
        <h1 className="neon-text text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
    </header>
  );
}

// Иллюстрация раздела: светлая и тёмная версии, нужную показывает CSS по теме.
export function Art({ name, size, className }: { name: string; size: number; className: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/art/${name}.webp`} alt="" width={size} height={size} className={`art art-light shrink-0 ${className}`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/art/${name}-dark.webp`} alt="" width={size} height={size} className={`art art-dark shrink-0 ${className}`} />
    </>
  );
}
