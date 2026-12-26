"use client";

import { useEffect, useRef, useState } from "react";
import { CLIPS } from "@/lib/character-clips";

// Ролик персонажа у верхнего края экрана в ответ на действие: форма с пометкой data-clip="имя"
// (вода, «Ложусь», «Проснулся», запись веса). Проигрывается один раз и исчезает.
// Кнопка с отрицательным значением (убрать стакан) ролик не запускает.
export function CharacterClip() {
  const [clip, setClip] = useState<{ name: string; n: number } | null>(null);
  const count = useRef(0);

  useEffect(() => {
    const onSubmit = (e: SubmitEvent) => {
      const name = (e.target as HTMLFormElement | null)?.dataset?.clip;
      if (!name || !CLIPS.has(name)) return;
      const value = (e.submitter as HTMLButtonElement | null)?.value;
      if (value && Number(value) < 0) return;
      setClip({ name, n: ++count.current });
    };
    document.addEventListener("submit", onSubmit);
    return () => document.removeEventListener("submit", onSubmit);
  }, []);

  if (!clip) return null;
  return (
    <div className="clip" role="status" aria-label="Анимация персонажа">
      <video key={clip.n} className="clip-video" autoPlay muted playsInline preload="auto" width={200} height={200}
        onEnded={() => setClip(null)} onError={() => setClip(null)}>
        <source src={`/clips/${clip.name}.mp4`} type="video/mp4" />
      </video>
    </div>
  );
}
