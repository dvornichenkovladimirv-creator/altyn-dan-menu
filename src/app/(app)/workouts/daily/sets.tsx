"use client";

import { useSyncExternalStore } from "react";
import { formatDay, today } from "@/lib/dates";
import { formatSet, type SetRow } from "@/lib/training";
import { deleteSet } from "../actions";
import { SetForm } from "../[id]/forms";

type Saved = SetRow & { id: number };

// Без сети экран открывается из копии, снятой, возможно, вчера: день берём по часам телефона.
const watch = (l: () => void) => { document.addEventListener("visibilitychange", l); return () => document.removeEventListener("visibilitychange", l); };
const useDay = (rendered: string) => useSyncExternalStore(watch, today, () => rendered);

export const DayLabel = ({ day }: { day: string }) => <>{formatDay(useDay(day))}</>;

export function DailySets({ day, item, workoutId, sets, last }: { day: string; item: number; workoutId: number | null; sets: Saved[]; last: { a: string; b: string } }) {
  const saved = useDay(day) === day ? sets : [];
  return (
    <>
      {saved.length > 0 && (
        <ol className="mt-2 divide-y divide-line">
          {saved.map((s, i) => (
            <li key={s.id} className="flex items-center justify-between py-1.5">
              <span><span className="mr-3 inline-block w-5 text-sm text-muted">{i + 1}</span><b className="tabular-nums">{formatSet(s)}</b></span>
              <form action={deleteSet}>
                <input type="hidden" name="id" value={s.id} /><input type="hidden" name="workout_id" value={workoutId ?? 0} />
                <button aria-label={`Удалить подход ${i + 1}`} className="grid size-8 place-items-center rounded-full text-lg text-muted">×</button>
              </form>
            </li>
          ))}
        </ol>
      )}
      <SetForm key={saved.length} item={item} kind="strength" last={last} done={saved.length} />
    </>
  );
}
