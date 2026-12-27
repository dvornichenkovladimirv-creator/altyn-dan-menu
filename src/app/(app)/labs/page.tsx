import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatRef, labNumber, labStatus } from "@/lib/labs";
import { BodyTabs } from "../body/tabs";
import { StatusMark } from "./status";
import { Hero } from "@/components/hero";

type Result = { name: string; name_key: string; value: number | null; value_text: string | null; unit: string | null; ref_low: number | null; ref_high: number | null; ref_text: string | null; lab_reports: { id: number; day: string } };
const short = (day: string) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export default async function LabsPage() {
  const supabase = await createClient();
  const [{ data: reports }, { data: results }] = await Promise.all([
    supabase.from("lab_reports").select("id,day,lab_name,lab_results(count)").order("day", { ascending: false }).limit(50),
    supabase.from("lab_results").select("name,name_key,value,value_text,unit,ref_low,ref_high,ref_text,lab_reports!inner(id,day)").limit(2000),
  ]);
  const rows = ((results ?? []) as unknown as Result[]).sort((a, b) => b.lab_reports.day.localeCompare(a.lab_reports.day) || b.lab_reports.id - a.lab_reports.id);

  // По каждому показателю берём последнее значение и считаем, сколько раз он сдавался.
  const markers = new Map<string, { latest: Result; count: number }>();
  for (const r of rows) {
    const m = markers.get(r.name_key);
    if (m) m.count += 1; else markers.set(r.name_key, { latest: r, count: 1 });
  }
  const list = [...markers.values()].map((m) => ({ ...m, status: labStatus(m.latest.value != null ? Number(m.latest.value) : null, m.latest.ref_low != null ? Number(m.latest.ref_low) : null, m.latest.ref_high != null ? Number(m.latest.ref_high) : null) }))
    .sort((a, b) => Number(b.status === "low" || b.status === "high") - Number(a.status === "low" || a.status === "high") || a.latest.name.localeCompare(b.latest.name, "ru"));
  const outside = list.filter((m) => m.status === "low" || m.status === "high").length;

  return (
    <div className="space-y-4">
      <Hero art="labs" title="Анализы" subtitle="Показатели и их динамика" />
      <BodyTabs active="labs" />

      <Link href="/labs/new" className="btn">Добавить анализ</Link>
      {list.length > 0 && <Link href="/report" className="block text-center text-sm font-semibold text-accent">Отчёт для врача в PDF</Link>}

      {list.length === 0 && (
        <p className="card text-sm text-muted">
          Загрузите фото или PDF бланка — приложение перепишет показатели в таблицу, а вы сверите их перед сохранением.
          Дальше по каждому показателю будет видна динамика.
        </p>
      )}

      {list.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Показатели</h2>
          <p className="text-sm text-muted">
            Последние значения. {outside > 0 ? `Вне референса лаборатории: ${outside}.` : "Все значения с указанным референсом — в его пределах."}
          </p>
          <ul className="mt-2 divide-y divide-line">
            {list.map(({ latest: r, count, status }) => (
              <li key={r.name_key}>
                <Link href={`/labs/marker?name=${encodeURIComponent(r.name_key)}`} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.name}</span>
                    <StatusMark status={status} />
                    <span className="block text-xs text-muted">{short(r.lab_reports.day)}{count > 1 ? ` · сдавался ${count} раз` : ""}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <b className="tabular-nums">{r.value != null ? labNumber(Number(r.value)) : r.value_text}</b>
                    <span className="block text-xs text-muted">{r.unit}</span>
                    <span className="block text-xs text-muted">{formatRef(r.ref_low != null ? Number(r.ref_low) : null, r.ref_high != null ? Number(r.ref_high) : null, r.ref_text)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(reports ?? []).length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Бланки</h2>
          <ul className="mt-2 divide-y divide-line">
            {(reports ?? []).map((r) => (
              <li key={r.id}>
                <Link href={`/labs/${r.id}`} className="flex items-center justify-between gap-3 py-2.5">
                  <span><span className="block font-medium">{short(r.day)}</span><span className="block text-sm text-muted">{r.lab_name ?? "Лаборатория не указана"}</span></span>
                  <span className="shrink-0 text-sm text-muted">{(r.lab_results as unknown as { count: number }[])[0]?.count ?? 0} показ.</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="px-1 text-xs text-muted">
        Приложение сравнивает результат только с референсом, напечатанным на вашем бланке, и не ставит диагнозов. Оценить результаты может только врач.
      </p>
    </div>
  );
}
