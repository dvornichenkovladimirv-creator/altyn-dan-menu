import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDay, shiftDay, today } from "@/lib/dates";
import { fmt } from "@/lib/meals";
import { SLEEP_MAX, SLEEP_MIN, formatSleep, hhmm, stats, type SleepNight } from "@/lib/sleep";
import { SleepForm } from "@/components/sleep-form";
import { deleteSleep } from "../today-actions";

type Row = SleepNight & { wake_time: string };

export default async function SleepPage() {
  const supabase = await createClient();
  const now = today();
  const { data } = await supabase.from("sleep_entries").select("day,bed_time,wake_time,minutes,quality")
    .gte("day", shiftDay(now, -29)).lte("day", now).order("day", { ascending: false });
  const rows = (data ?? []) as Row[];
  const week = stats(rows.filter((r) => r.day > shiftDay(now, -7)));
  const month = stats(rows);

  // Столбики за 14 ночей; пустые дни остаются пустыми.
  const days = Array.from({ length: 14 }, (_, i) => shiftDay(now, i - 13));
  const top = Math.max(SLEEP_MAX + 60, ...rows.map((r) => r.minutes));
  const todayRow = rows.find((r) => r.day === now);
  const lastRow = rows[0];

  return (
    <div className="space-y-4">
      <header className="rise flex items-center gap-3">
        <Link href="/" aria-label="Назад" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sleep/night.webp" alt="" width={56} height={56} className="art size-14 shrink-0 rounded-2xl object-cover" />
        <div className="min-w-0">
          <h1 className="neon-text font-bold tracking-tight">Сон</h1>
          <p className="text-sm text-muted">Режим и длительность</p>
        </div>
      </header>

      <section className="card">
        <h2 className="font-semibold">{todayRow ? "Сон этой ночью" : "Запишите сон этой ночью"}</h2>
        <div className="mt-3">
          <SleepForm day={now} bed={hhmm(todayRow?.bed_time ?? lastRow?.bed_time ?? "23:00")} wake={hhmm(todayRow?.wake_time ?? lastRow?.wake_time ?? "07:00")}
            quality={todayRow?.quality ?? null} submit={todayRow ? "Сохранить изменения" : "Записать сон"} />
        </div>
      </section>

      {week && (
        <section className="card">
          <h2 className="font-semibold">Последние две недели</h2>
          <ol className="relative mt-3 flex h-28 items-end gap-1" aria-label="Длительность сна по ночам">
            <span aria-hidden className="pointer-events-none absolute inset-x-0 rounded bg-accent/10" style={{ bottom: `${(SLEEP_MIN / top) * 100}%`, height: `${((SLEEP_MAX - SLEEP_MIN) / top) * 100}%` }} />
            {days.map((d) => {
              const r = rows.find((x) => x.day === d);
              return (
                <li key={d} className="flex h-full flex-1 flex-col justify-end" title={r ? `${formatDay(d)}: ${formatSleep(r.minutes)}` : formatDay(d)}>
                  {r && <span className={`bar block rounded-t-md ${r.minutes < SLEEP_MIN ? "bg-protein" : "bg-carbs"}`} style={{ height: `${(r.minutes / top) * 100}%`, transformOrigin: "bottom" }} />}
                  <span className="sr-only">{formatDay(d)}: {r ? formatSleep(r.minutes) : "нет записи"}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-1 text-[11px] text-muted">Полоса — ориентир 7–9 часов. Красным — ночи короче 7 часов.</p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div><dd className="font-semibold">{formatSleep(week.avgMinutes)}</dd><dt className="text-[11px] text-muted">в среднем за 7 дней</dt></div>
            <div><dd className="font-semibold">{week.inNorm} из {week.nights}</dd><dt className="text-[11px] text-muted">ночей в норме</dt></div>
            <div><dd className="font-semibold">{week.avgBed}</dd><dt className="text-[11px] text-muted">обычно ложитесь</dt></div>
          </dl>
          <p className="mt-3 text-sm">
            {week.nights < 3 ? "Запишите хотя бы три ночи — тогда будет видно, насколько ровный у вас режим."
              : week.regular ? `Режим ровный: время отбоя гуляет примерно на ${week.bedSpread} мин. Так организму проще высыпаться.`
              : `Время отбоя гуляет примерно на ${fmt(week.bedSpread / 60, 1)} ч. Ровный режим часто важнее лишнего часа сна — попробуйте ложиться в одно время.`}
          </p>
          {month && month.nights > week.nights && <p className="mt-1 text-sm text-muted">За 30 дней: в среднем {formatSleep(month.avgMinutes)}, записано ночей — {month.nights}.</p>}
        </section>
      )}

      {rows.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Записи</h2>
          <ul className="mt-2 divide-y divide-line">
            {rows.slice(0, 14).map((r) => (
              <li key={r.day} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{formatDay(r.day)}</p>
                  <p className="text-sm text-muted">{hhmm(r.bed_time)} → {hhmm(r.wake_time)}{r.quality ? ` · оценка ${r.quality} из 5` : ""}</p>
                </div>
                <p className={`font-semibold tabular-nums ${r.minutes < SLEEP_MIN ? "text-protein" : ""}`}>{formatSleep(r.minutes)}</p>
                <form action={deleteSleep}>
                  <input type="hidden" name="day" value={r.day} />
                  <button aria-label={`Удалить запись сна: ${formatDay(r.day)}`} className="grid size-9 place-items-center rounded-full text-xl text-muted">×</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-muted">Ориентир 7–9 часов — общая рекомендация для взрослых, а не медицинское назначение. Если не высыпаетесь неделями при нормальной длительности сна, обсудите это с врачом.</p>
    </div>
  );
}
