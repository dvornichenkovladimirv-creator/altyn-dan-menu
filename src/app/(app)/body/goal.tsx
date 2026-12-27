import { checkpoints, goalStatus, type GoalPlan } from "@/lib/goal";
import type { WeightPoint } from "@/lib/weight";

const kg = (n: number, d = 1) => n.toLocaleString("ru-RU", { minimumFractionDigits: d === 1 ? 1 : 0, maximumFractionDigits: d });
const short = (day: string) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const MARK = { hit: ["✓", "text-accent"], miss: ["✕", "text-protein"], next: ["→", "text-accent"], future: ["○", "text-muted"], unknown: ["?", "text-muted"] } as const;

// Цель со сроком: где вы относительно графика, какой темп нужен и контрольные точки.
export function GoalCard({ plan, smooth, today, needKcal, norm }: { plan: GoalPlan; smooth: WeightPoint[]; today: string; needKcal: ((ratePerWeek: number) => number | null) | null; norm: number | null }) {
  const current = smooth[smooth.length - 1]?.kg ?? plan.startKg;
  const s = goalStatus(plan, current, today);
  const verdict = {
    done: "Цель достигнута!", on: "Идёте по графику.", ahead: `Опережаете график на ${kg(s.gapKg)} кг.`,
    behind: `Отстаёте от графика на ${kg(s.gapKg)} кг.`, late: `Срок вышел, до цели осталось ${kg(Math.abs(current - plan.targetKg))} кг.`,
  }[s.state];
  const active = s.state !== "done" && s.state !== "late";
  const kcal = active && !s.tooFast && needKcal ? needKcal(s.needPerWeek) : null;
  return (
    <section className="card space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{kg(plan.targetKg)} кг к {short(plan.targetDay)}</h2>
        {active && <p className="shrink-0 text-sm text-muted">дней: {s.daysLeft}</p>}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={s.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Пройдено до цели">
        <div className="bar h-full rounded-full bg-accent" style={{ width: `${s.percent}%` }} />
      </div>
      <p className="text-sm"><b className={s.state === "behind" || s.state === "late" ? "text-protein" : "text-accent"}>{verdict}</b> {s.percent} % пути: {kg(plan.startKg)} → {kg(current)} кг.</p>
      {active && !s.tooFast && Math.abs(s.needPerWeek) >= 0.01 && (
        <p className="text-sm text-muted">
          Чтобы успеть, нужно {s.needPerWeek < 0 ? "−" : "+"}{kg(Math.abs(s.needPerWeek), 2)} кг в неделю.
          {kcal != null && norm != null && (Math.abs(kcal - norm) < 75 ? ` Ваша норма ${kg(norm, 0)} ккал этому соответствует.` : ` Это около ${kg(kcal, 0)} ккал в день, сейчас норма ${kg(norm, 0)}.`)}
        </p>
      )}
      {active && s.tooFast && <p className="rounded-xl bg-accent-soft p-3 text-sm">К этой дате пришлось бы худеть или набирать слишком быстро. Разумный срок теперь — {short(s.newDay)}: поменяйте дату ниже, это лучше, чем голодать.</p>}
      {s.state === "late" && <p className="text-sm text-muted">Поставьте новую дату ниже. Разумный срок — не раньше {short(s.newDay)}.</p>}
      <ol className="space-y-1.5 border-t border-line pt-3 text-sm" aria-label="Контрольные точки">
        {checkpoints(plan, smooth, today).map((c) => (
          <li key={c.day} className="flex items-center justify-between">
            <span className={c.result === "next" ? "font-semibold" : c.result === "future" ? "text-muted" : ""}><span aria-hidden className={`mr-2 inline-block w-4 text-center ${MARK[c.result][1]}`}>{MARK[c.result][0]}</span>{short(c.day)}{c.result === "miss" ? " · не дошли" : c.result === "unknown" ? " · не взвешивались" : ""}</span>
            <span className="tabular-nums">{kg(c.kg)} кг</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
