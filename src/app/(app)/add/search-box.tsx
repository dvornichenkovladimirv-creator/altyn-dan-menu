"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Поиск обновляет адрес страницы с небольшой задержкой; результаты рендерит сервер.
export function SearchBox({ initial }: { initial: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(initial);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      const next = new URLSearchParams(params);
      if (q.trim()) next.set("q", q.trim()); else next.delete("q");
      router.replace(`/add?${next}`);
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoFocus
      placeholder="Найти продукт или блюдо" aria-label="Поиск" className="field" />
  );
}
