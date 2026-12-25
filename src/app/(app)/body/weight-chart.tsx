"use client";

import { useState } from "react";

type Point = { day: string; kg: number; trend: number };

const W = 340, H = 180, L = 34, R = 44, T = 12, B = 22;
const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
const shortDate = (day: string) =>
  new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const kg = (n: number) => n.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// График веса: точки — взвешивания, линия — сглаженный тренд, пунктир — цель.
// legend: null — одна серия (линия идёт через сами точки), легенда не нужна.
export function WeightChart({ points, target, unit = "кг", subject = "веса", legend = { points: "взвешивания", line: "тренд" } }: {
  points: Point[]; target: number | null; unit?: string; subject?: string; legend?: { points: string; line: string } | null;
}) {
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return null;

  const x0 = dayNumber(points[0].day);
  const x1 = Math.max(dayNumber(points[points.length - 1].day), x0 + 1);
  const values = points.flatMap((p) => [p.kg, p.trend]);
  // Цель попадает в шкалу, только если она рядом с данными, иначе график сплющится.
  const lo0 = Math.min(...values), hi0 = Math.max(...values);
  const showTarget = target != null && target > lo0 - 6 && target < hi0 + 6;
  const lo = Math.floor(Math.min(lo0, showTarget ? target! : lo0) - 0.5);
  const hi = Math.ceil(Math.max(hi0, showTarget ? target! : hi0) + 0.5);

  const x = (day: string) => L + ((dayNumber(day) - x0) / (x1 - x0)) * (W - L - R);
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const ticks = [lo, (lo + hi) / 2, hi];
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.trend).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const a = active != null ? points[active] : null;

  function pick(clientX: number, el: SVGSVGElement) {
    const box = el.getBoundingClientRect();
    const px = ((clientX - box.left) / box.width) * W;
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(x(p.day) - px) < Math.abs(x(points[best].day) - px)) best = i; });
    setActive(best);
  }

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y select-none" role="img"
        aria-label={`График ${subject}: с ${shortDate(points[0].day)} по ${shortDate(last.day)}, сейчас ${kg(last.kg)} ${unit}`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setActive(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={L - 6} y={y(t) + 3.5} textAnchor="end" fontSize="10" fill="var(--muted)">{Math.round(t * 10) / 10}</text>
          </g>
        ))}
        <text x={L} y={H - 5} fontSize="10" fill="var(--muted)">{shortDate(points[0].day)}</text>
        <text x={W - R} y={H - 5} textAnchor="end" fontSize="10" fill="var(--muted)">{shortDate(last.day)}</text>

        {showTarget && (
          <g>
            <line x1={L} x2={W - R} y1={y(target!)} y2={y(target!)} stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="4 4" />
            <text x={W - R + 5} y={y(target!) + 3.5} fontSize="10" fill="var(--muted)">цель</text>
          </g>
        )}

        {points.map((p) => (
          <circle key={p.day} cx={x(p.day)} cy={y(p.kg)} r="3.5" fill="var(--accent)" fillOpacity="0.3" />
        ))}
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={x(last.day)} cy={y(last.trend)} r="4" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
        <text x={W - R + 5} y={y(last.trend) + (showTarget && Math.abs(y(last.trend) - y(target!)) < 12 ? -8 : 3.5)}
          fontSize="11" fontWeight="600" fill="var(--foreground)">{kg(last.trend)}</text>

        {a && (
          <g pointerEvents="none">
            <line x1={x(a.day)} x2={x(a.day)} y1={T} y2={H - B} stroke="var(--muted)" strokeWidth="1" />
            <circle cx={x(a.day)} cy={y(a.kg)} r="4.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
          </g>
        )}
      </svg>

      <figcaption className="mt-1 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-live="polite">
        {a ? (
          <span className="text-foreground">{shortDate(a.day)}: <b>{kg(a.kg)} {unit}</b>{legend ? `, ${legend.line} ${kg(a.trend)}` : ""}</span>
        ) : (
          <>
            {legend && <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-accent/30" />{legend.points}</span>}
            {legend && <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-accent" />{legend.line}</span>}
            {!legend && <span>Коснитесь графика, чтобы увидеть значение</span>}
            {showTarget && <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-muted" />цель {kg(target!)} {unit}</span>}
          </>
        )}
      </figcaption>
    </figure>
  );
}
