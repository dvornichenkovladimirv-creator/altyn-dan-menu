import { takeSlot, toggleSupplement } from "@/app/(app)/vitamins/actions";
import { SLOTS, SLOT_KEYS, type Supplement } from "@/lib/supplements";

// Приём на сегодня по времени суток: отметка по одному или всё сразу.
export function SupplementsToday({ list, day }: { list: Supplement[]; day: string }) {
  return (
    <div className="space-y-4">
      {SLOT_KEYS.map((slot) => {
        const items = list.filter((s) => s.slot === slot);
        if (!items.length) return null;
        const left = items.filter((s) => !s.supplement_marks.some((m) => m.day === day)).length;
        return (
          <div key={slot}>
            <p className="text-sm text-muted">{SLOTS[slot]}{left === 0 ? " · принято" : ""}</p>
            <ul className="divide-y divide-line">
              {items.map((s) => {
                const on = s.supplement_marks.some((m) => m.day === day);
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{s.title}</p>
                      {s.dose && <p className="truncate text-xs text-muted">{s.dose}</p>}
                    </div>
                    <form action={toggleSupplement}>
                      <input type="hidden" name="id" value={s.id} />
                      <button aria-pressed={on} aria-label={`Принял: ${s.title}`} className={`grid size-10 place-items-center rounded-full border-2 text-lg font-bold ${on ? "pop border-accent bg-accent text-on-accent" : "border-line text-muted"}`}>✓</button>
                    </form>
                  </li>
                );
              })}
            </ul>
            {left > 0 && (
              <form action={takeSlot} className="mt-1">
                <input type="hidden" name="slot" value={slot} />
                <button className="btn">Принял всё и выпил стакан воды</button>
              </form>
            )}
          </div>
        );
      })}
    </div>
  );
}
