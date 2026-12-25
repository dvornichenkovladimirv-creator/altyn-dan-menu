import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/dates";
import { formatRef, labNumber, labStatus } from "@/lib/labs";
import { StatusMark } from "../status";
import { deleteReport } from "../actions";

type Row = { id: number; position: number; name: string; name_key: string; value: number | null; value_text: string | null; unit: string | null; ref_low: number | null; ref_high: number | null; ref_text: string | null };
const num = (v: number | null) => (v != null ? Number(v) : null);

export default async function LabReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: report } = await supabase.from("lab_reports")
    .select("id,day,lab_name,note,lab_results(id,position,name,name_key,value,value_text,unit,ref_low,ref_high,ref_text)").eq("id", Number(id) || 0).maybeSingle();
  if (!report) notFound();
  const rows = [...(report.lab_results as Row[])].sort((a, b) => a.position - b.position);

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-3">
        <Link href="/labs" aria-label="Назад" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight">{formatDay(report.day)}</h1>
          <p className="text-sm text-muted">{report.lab_name ?? "Лаборатория не указана"} · {rows.length} показ.</p>
          {report.note && <p className="mt-1 text-sm">{report.note}</p>}
        </div>
      </header>

      <section className="card">
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/labs/marker?name=${encodeURIComponent(r.name_key)}`} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block font-medium">{r.name}</span>
                  <StatusMark status={labStatus(num(r.value), num(r.ref_low), num(r.ref_high))} />
                </span>
                <span className="shrink-0 text-right">
                  <b className="tabular-nums">{r.value != null ? labNumber(Number(r.value)) : r.value_text}</b> <span className="text-sm text-muted">{r.unit}</span>
                  <span className="block text-xs text-muted">{formatRef(num(r.ref_low), num(r.ref_high), r.ref_text)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <form action={deleteReport}>
        <input type="hidden" name="id" value={report.id} />
        <button className="w-full py-2 text-sm font-semibold text-protein">Удалить этот анализ</button>
      </form>
    </div>
  );
}
