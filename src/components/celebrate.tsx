"use client";

import { useEffect, useState } from "react";

// Салют из искр при достижении цели. Срабатывает один раз на ключ (например, «вода за 25 декабря»):
// отметка хранится в браузере, поэтому при повторном открытии экрана салюта нет.
const SPARKS = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.2;
  const dist = 90 + ((i * 37) % 80);
  return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist - 40, delay: (i % 5) * 0.03, size: 5 + (i % 4) * 2, hue: i % 4 };
});
const COLORS = ["#ff7a1a", "#ffd23f", "#3db8ff", "#ffffff"];

export function Celebrate({ id, active, label }: { id: string; active: boolean; label: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!active) return;
    const key = `celebrated:${id}`;
    let timer: ReturnType<typeof setTimeout> | undefined;
    Promise.resolve().then(() => {
      try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { return; }
      setShow(true);
      if ("vibrate" in navigator) navigator.vibrate([20, 40, 20]);
      timer = setTimeout(() => setShow(false), 2200);
    });
    return () => { if (timer) clearTimeout(timer); };
  }, [id, active]);

  if (!show) return null;
  return (
    <div className="celebrate" role="status">
      <div className="celebrate-burst" aria-hidden>
        {SPARKS.map((s, i) => (
          <span key={i} style={{ "--x": `${s.x}px`, "--y": `${s.y}px`, width: s.size, height: s.size, background: COLORS[s.hue], animationDelay: `${s.delay}s` } as React.CSSProperties} />
        ))}
      </div>
      <p className="celebrate-label">{label}</p>
    </div>
  );
}
