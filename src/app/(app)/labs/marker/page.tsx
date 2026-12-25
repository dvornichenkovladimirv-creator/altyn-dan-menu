import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatRef, labNumber, labStatus } from "@/lib/labs";
import { WeightChart } from "../../body/weight-chart";
import { StatusMark } from "../status";

type Row = { name: string; value: number | null; value_text: string | null; unit: string | null; ref_low: number | null; ref_high: number | null; ref_text: string | null; lab_reports: { id: number; day: string; lab_name: string | null } };
const num = (v: number | null) => (v != null ? Number(v) : null);
const short = (day: string) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export default async function MarkerPage({ searchParams }: { searchParams: Promise<{ name?: string }> }) {
  const key = ((await searchParams).name ?? "").slice(0, 120);
  const supabase = await createClient();
  const { data } = await supabase.from("lab_results")
    .select("name,value,value_text,unit,ref_low,ref_high,ref_text,lab_reports!inner(id,day,lab_name)").eq("name_key", key).limit(200);
  const rows = ((data ?? []) as unknown as Row[]).sort((a, b) => a.lab_reports.day.localeCompare(b.lab_reports.day) || a.lab_reports.id - b.lab_reports.id);
  if (!rows.length) notFound();
  const last = rows[rows.length - 1];

  // График строим, только если единицы у всех значений одинаковые: иначе точки несравнимы.
  const numeric = rows.filter((r) => r.value != null);
  const units = new Set(numeric.map((r) => (r.unit ?? "").trim().toLowerCase()));
  const byDay = new Map(numeric.map((r) => [r.lab_reports.day, Number(r.value)]));
  const points = [...byDay].map(([day, v]) => ({ day, kg: v, trend: v }));
  const canChart = points.length >= 2 && units.size === 1;

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-3">
        <Link href="/labs" aria-label="Назад" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight">{last.name}</h1>
          <p className="text-sm text-muted">Сдавался {rows.length} раз</p>
        </div>
      </header>

      <section className="card">
        <p className="text-sm text-muted">Последний результат · {short(last.lab_reports.day)}</p>
        <p className="mt-1 text-3xl font-bold tracking-tight">
          {last.value != null ? labNumber(Number(last.value)) : last.value_text} <span className="text-base font-medium text-muted">{last.unit}</span>
        </p>
        <StatusMark status={labStatus(num(last.value), num(last.ref_low), num(last.ref_high))} />
        {formatRef(num(last.ref_low), num(last.ref_high), last.ref_text) && (
          <p className="text-sm text-muted">Референс лаборатории: {formatRef(num(last.ref_low), num(last.ref_high), last.ref_text)} {last.unit}</p>
        )}
        {canChart && <div className="mt-3"><WeightChart points={points} target={null} unit={last.unit ?? ""} subject={`показателя «${last.name}»`} legend={null} /></div>}
        {!canChart && points.length >= 2 && units.size > 1 && (
          <p className="mt-3 rounded-xl bg-accent-soft p-3 text-sm">В разных бланках у показателя разные единицы измерения, поэтому график не строится. Значения ниже — в исходных единицах.</p>
        )}
        {points.length < 2 && <p className="mt-2 text-sm text-muted">График появится после второго анализа с этим показателем.</p>}
      </section>

      <section className="card">
        <h2 className="font-semibold">История</h2>
        <ul className="mt-2 divide-y divide-line">
          {[...rows].reverse().map((r, i) => (
            <li key={i}>
              <Link href={`/labs/${r.lab_reports.id}`} className="flex items-center justify-between gap-3 py-2.5">
                <span><span className="block">{short(r.lab_reports.day)}</span><StatusMark status={labStatus(num(r.value), num(r.ref_low), num(r.ref_high))} /></span>
                <span className="shrink-0 text-right">
                  <b className="tabular-nums">{r.value != null ? labNumber(Number(r.value)) : r.value_text}</b> <span className="text-sm text-muted">{r.unit}</span>
                  <span className="block text-xs text-muted">{formatRef(num(r.ref_low), num(r.ref_high), r.ref_text)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="px-1 text-xs text-muted">Референсы у разных лабораторий отличаются, поэтому каждое значение сравнивается со своим бланком. Это не медицинское заключение.</p>
    </div>
  );
}
