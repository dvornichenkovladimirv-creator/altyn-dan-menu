import Link from "next/link";
import { PERIODS, SECTIONS } from "@/lib/report";

const LABEL: Record<(typeof PERIODS)[number], string> = { 30: "Месяц", 90: "3 месяца", 180: "Полгода", 365: "Год" };

export default function ReportPage() {
  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <Link href="/profile" aria-label="Назад" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <h1 className="text-xl font-bold tracking-tight">Отчёт и данные</h1>
      </header>

      {/* Обычная форма: браузер сам скачивает файл, ответ приходит как вложение. */}
      <form action="/report/pdf" className="card space-y-3">
        <div>
          <h2 className="font-semibold">Отчёт для врача</h2>
          <p className="text-sm text-muted">PDF на 1–3 страницы: можно показать с телефона, отправить или распечатать.</p>
        </div>
        <div>
          <label className="label" htmlFor="days">За какой период</label>
          <select id="days" name="days" defaultValue={90} className="field">{PERIODS.map((p) => <option key={p} value={p}>{LABEL[p]}</option>)}</select>
        </div>
        <fieldset className="space-y-2">
          <legend className="label">Что включить</legend>
          {Object.entries(SECTIONS).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-3 py-1">
              <span>{label}</span>
              <input type="checkbox" name="s" value={key} defaultChecked className="size-5 accent-(--accent)" />
            </label>
          ))}
        </fieldset>
        <button className="btn">Скачать PDF</button>
        <p className="text-xs text-muted">В отчёте только цифры, без диагнозов. Анализы берутся последние, даже если они старше периода.</p>
      </form>

      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold">Все мои данные</h2>
          <p className="text-sm text-muted">Таблица Excel: питание, вес, замеры, сон, вода, шаги, тренировки, анализы, привычки, свои блюда. Фото в файл не входят.</p>
        </div>
        <a href="/report/data" download className="btn !bg-surface !text-accent border border-line !shadow-none">Скачать Excel</a>
        <p className="text-xs text-muted">В обоих файлах личные сведения о здоровье — отправляйте их только тем, кому доверяете.</p>
      </section>
    </div>
  );
}
