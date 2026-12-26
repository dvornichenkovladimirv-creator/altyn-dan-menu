"use client";

import { useEffect, useState } from "react";
import { Celebrate } from "./celebrate";

// Салют, когда персонаж перешёл на новый уровень формы или у него проявились мышцы.
// Прошлый уровень помним в браузере; при первом показе просто запоминаем, без салюта.
export function LevelUp({ fat, muscle }: { fat: number; muscle: number }) {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const saved = localStorage.getItem("avatar:level");
        localStorage.setItem("avatar:level", `${fat}-${muscle}`);
        if (!saved) return;
        const [f, m] = saved.split("-").map(Number);
        if (fat > f) setLabel(`Новый уровень формы: ${fat} из 5!`);
        else if (muscle > m) setLabel("У персонажа проявились мышцы!");
      } catch { /* без хранилища салюта не будет */ }
    });
  }, [fat, muscle]);

  return label ? <Celebrate id={`level:${fat}-${muscle}`} active label={label} /> : null;
}
