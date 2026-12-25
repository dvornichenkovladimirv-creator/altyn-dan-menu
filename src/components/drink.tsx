"use client";

import { useEffect, useState } from "react";

// Когда на главном экране добавляют воду, персонаж выпивает стакан: три кадра подряд.
// Слушаем отправку формы с пометкой data-drink; убавление воды («−») анимацию не запускает.
const FRAMES = ["/drink/d1.webp", "/drink/d2.webp", "/drink/d3.webp"];
// Полный стакан → пьёт → пустой стакан; всего около четырёх секунд.
const SHOW = { sip: 1100, done: 2500, hide: 4200 };

export function Drink() {
  const [frame, setFrame] = useState<number | null>(null);

  useEffect(() => {
    // Заранее подгружаем кадры, чтобы первая анимация не мигала.
    FRAMES.forEach((src) => { const img = new Image(); img.src = src; });
    let timers: ReturnType<typeof setTimeout>[] = [];
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement | null;
      const value = Number((e.submitter as HTMLButtonElement | null)?.value);
      if (!form?.matches?.("form[data-drink]") || !(value > 0)) return;
      timers.forEach(clearTimeout);
      setFrame(0);
      timers = [
        setTimeout(() => setFrame(1), SHOW.sip),
        setTimeout(() => setFrame(2), SHOW.done),
        setTimeout(() => setFrame(null), SHOW.hide),
      ];
    };
    document.addEventListener("submit", onSubmit);
    return () => { document.removeEventListener("submit", onSubmit); timers.forEach(clearTimeout); };
  }, []);

  if (frame === null) return null;
  return (
    <div className="drink" role="status" aria-label="Стакан воды выпит">
      <div className="drink-card">
        {FRAMES.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" width={180} height={180} className={i === frame ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}
