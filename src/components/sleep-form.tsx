import { saveSleep } from "@/app/(app)/today-actions";

const QUALITY = ["Плохо", "Так себе", "Нормально", "Хорошо", "Отлично"];

// Форма записи сна: когда лёг, когда встал и как спалось. Используется на главном экране и в разделе сна.
export function SleepForm({ day, bed = "23:00", wake = "07:00", quality = null, submit = "Записать сон" }: {
  day: string; bed?: string; wake?: string; quality?: number | null; submit?: string;
}) {
  return (
    <form action={saveSleep} className="space-y-3">
      <input type="hidden" name="day" value={day} />
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted">Лёг
          <input type="time" name="bed_time" defaultValue={bed} required className="field !py-2.5" />
        </label>
        <label className="text-xs text-muted">Встал
          <input type="time" name="wake_time" defaultValue={wake} required className="field !py-2.5" />
        </label>
      </div>
      <fieldset>
        <legend className="text-xs text-muted">Как спалось</legend>
        <div className="mt-1 grid grid-cols-5 gap-1.5">
          {QUALITY.map((label, i) => (
            <label key={label} className="cursor-pointer">
              <input type="radio" name="quality" value={i + 1} defaultChecked={quality === i + 1} className="peer sr-only" />
              <span className="block rounded-xl border border-line bg-surface px-1 py-2 text-center text-[11px] font-medium peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent">{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className="btn">{submit}</button>
    </form>
  );
}
