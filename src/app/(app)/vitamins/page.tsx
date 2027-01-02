import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { shiftDay, today } from "@/lib/dates";
import { labNumber } from "@/lib/labs";
import { PRESETS, SLOTS, SLOT_KEYS, takenOf, type Supplement } from "@/lib/supplements";
import { Hero } from "@/components/hero";
import { SupplementsToday } from "@/components/supplements-today";
import { BodyTabs } from "../body/tabs";
import { archiveSupplement } from "./actions";
import { SupplementForm } from "./form";

type Lab = { name: string; name_key: string; value: number | null; value_text: string | null; unit: string | null; lab_reports: { day: string } };

export default async function VitaminsPage() {
  const db = await createClient(), now = today(), days = Array.from({ length: 14 }, (_, i) => shiftDay(now, i - 13));
  const [{ data }, { data: results }] = await Promise.all([
    db.from("supplements").select("id,title,dose,slot,start_day,supplement_marks(day)").eq("archived", false).gte("supplement_marks.day", days[0]).order("id"),
    db.from("lab_results").select("name,name_key,value,value_text,unit,lab_reports!inner(day)").limit(2000),
  ]);
  const list = ((data ?? []) as unknown as Supplement[]).sort((a, b) => SLOT_KEYS.indexOf(a.slot) - SLOT_KEYS.indexOf(b.slot) || a.id - b.id);
  const labs = ((results ?? []) as unknown as Lab[]).sort((a, b) => b.lab_reports.day.localeCompare(a.lab_reports.day));
  const checks = PRESETS.filter((p) => p.lab).map((p) => ({ title: p.title, last: labs.find((r) => p.lab!.test(r.name)) }));

  return (
    <div className="space-y-4">
      <Hero art="labs" title="Витамины" subtitle="Что и когда принимать" />
      <BodyTabs active="vitamins" />

      {list.length === 0 ? (
        <p className="card text-sm text-muted">Добавьте то, что уже принимаете. Список на сегодня появится здесь и на главном экране, а в час приёма придёт напоминание.</p>
      ) : (
        <section className="card">
          <h2 className="mb-2 font-semibold">Сегодня</h2>
          <SupplementsToday list={list} day={now} />
        </section>
      )}

      <SupplementForm />

      {list.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Мой список</h2>
          <ul className="mt-1 divide-y divide-line">
            {list.map((s) => {
              const t = takenOf(s.supplement_marks.map((m) => m.day), s.start_day, days);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.title}</p>
                    <p className="text-xs text-muted">{SLOTS[s.slot]} · принято дней: {t.taken} из {t.of}</p>
                  </div>
                  <form action={archiveSupplement}><input type="hidden" name="id" value={s.id} /><button aria-label={`Убрать: ${s.title}`} className="py-2 text-sm font-medium text-muted">Убрать</button></form>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card">
        <h2 className="font-semibold">Проверить анализом</h2>
        <p className="text-sm text-muted">Сдавайте утром натощак, 8–12 часов без еды, воду можно. За сутки без жирного, алкоголя и тренировки. Витамин D не принимайте 3 дня до сдачи.</p>
        <ul className="mt-1 divide-y divide-line">
          {checks.map(({ title, last }) => (
            <li key={title}>
              <Link href={last ? `/labs/marker?name=${encodeURIComponent(last.name_key)}` : "/labs/new"} className="flex items-center justify-between gap-3 py-2.5">
                <span className="font-medium">{title}</span>
                <span className="text-right text-sm">{last ? <b className="tabular-nums">{last.value != null ? labNumber(Number(last.value)) : last.value_text} {last.unit}</b> : <span className="text-accent">Добавить анализ</span>}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="px-1 text-xs text-muted">Это список для отметок, а не назначение. Фото банки читает сервис Claude, в приложении оно не хранится. Дозу берите с банки или у врача; при болезнях и постоянных лекарствах сначала спросите врача. Пределы — NIH (США) и EFSA (Европа).</p>
    </div>
  );
}
