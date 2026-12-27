// Подсказка на сегодня по прошлой тренировке. Двойная прогрессия: сначала добираем повторы
// до верхней границы плана, затем прибавляем вес и возвращаемся к нижней.
import type { SetRow } from "./training.ts";

export type Tip = { text: string; set?: { weight_kg: number; reps: number } }; // set — чем заполнить форму

// «3 × 8–10» → подходы и границы; «50» или «50 всего» → общее число повторов.
export function parsePlan(plan: string | null): { sets?: number; min?: number; max?: number; total?: number } {
  const s = (plan ?? "").replace(/,/g, ".").toLowerCase();
  const m = /(\d+)\s*[×xх]\s*(\d+)(?:\s*[–—-]\s*(\d+))?/.exec(s);
  if (m) return { sets: Number(m[1]), min: Number(m[2]), max: Number(m[3] ?? m[2]) };
  const total = /^\s*(\d+)(?:\s+всего.*)?\s*$/.exec(s);
  return total ? { total: Number(total[1]) } : {};
}

const n = (v: number) => v.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const stepFor = (kg: number) => (kg < 10 ? 1 : 2.5);
const toStep = (kg: number) => (kg < 10 ? Math.round(kg) : Math.round(kg / 2.5) * 2.5);
const repsWord = (k: number) => (k % 10 === 1 && k % 100 !== 11 ? "повтор" : k % 10 >= 2 && k % 10 <= 4 && (k % 100 < 12 || k % 100 > 14) ? "повтора" : "повторов");

// daysAgo — сколько дней прошло с прошлого раза.
export function nextTip(prev: SetRow[], plan: string | null, daysAgo: number): Tip | null {
  if (!prev.length) return null;

  const timed = prev.filter((s) => s.reps == null && Number(s.minutes ?? 0) > 0);
  if (timed.length) {
    const minutes = Math.max(...timed.map((s) => Number(s.minutes)));
    if (daysAgo > 21) return { text: `Был перерыв ${daysAgo} дн. — начните с ${n(Math.max(1, Math.round(minutes * 0.8)))} мин.` };
    return { text: `Попробуйте ${n(minutes + Math.max(1, Math.round(minutes * 0.05)))} мин — чуть дольше прошлого раза.` };
  }

  const p = parsePlan(plan);
  const sets = prev.filter((s) => Number(s.reps ?? 0) > 0);
  if (!sets.length) return null;
  const weight = Math.max(...sets.map((s) => Number(s.weight_kg ?? 0)));

  if (!(weight > 0)) {
    // Свой вес: важны общее число повторов и число подходов.
    const reps = sets.map((s) => Number(s.reps));
    const done = reps.reduce((a, r) => a + r, 0), best = Math.max(...reps);
    if (daysAgo > 21) return { text: `Был перерыв ${daysAgo} дн. — сделайте около ${Math.max(1, Math.round(done * 0.7))} повторов и посмотрите на самочувствие.` };
    if (p.total) {
      if (done < p.total) return { text: `Прошлый раз вышло ${done} из ${p.total}. Попробуйте ${Math.min(p.total, done + Math.max(1, Math.round(done * 0.05)))}.` };
      if (sets.length === 1) return { text: `${p.total} за один подход уже есть. Усложните: медленнее вниз или пауза внизу.` };
      return { text: `${p.total} ${repsWord(p.total)} есть. Первым подходом попробуйте ${best + 1} вместо ${best} — потом соберёте в меньшее число подходов.` };
    }
    return { text: `Прибавьте 1 повтор хотя бы в одном подходе: прошлый раз лучший был ${best}.` };
  }

  // Рабочие подходы — с наибольшим весом; разминочные с меньшим не учитываем.
  const work = sets.filter((s) => Number(s.weight_kg) === weight).map((s) => Number(s.reps));
  const min = p.min ?? 8, max = p.max ?? 12, low = Math.min(...work);
  if (daysAgo > 21) {
    const back = Math.max(1, toStep(weight * 0.9));
    return { text: `Был перерыв ${daysAgo} дн. — начните с ${n(back)} кг × ${min}.`, set: { weight_kg: back, reps: min } };
  }
  const enough = work.length >= Math.min(p.sets ?? 2, 2);
  if (low >= max && enough) {
    const next = weight + stepFor(weight);
    return { text: `Все подходы по ${max}+ — пора прибавить: ${n(next)} кг × ${min}.`, set: { weight_kg: next, reps: min } };
  }
  if (Math.max(...work) < min - 2) {
    const back = Math.max(1, Math.min(weight - stepFor(weight), toStep(weight * 0.9)));
    return { text: `Вес пока тяжёлый: до ${min} повторов не хватило. Попробуйте ${n(back)} кг × ${min}.`, set: { weight_kg: back, reps: min } };
  }
  if (low >= max) return { text: `${n(weight)} кг × ${max} получилось. Повторите в ${p.sets ?? 3} подходах — тогда прибавим вес.` };
  return { text: `Тот же вес ${n(weight)} кг, но на 1 повтор больше в слабом подходе: ${low + 1} вместо ${low}. Цель — ${max} во всех.` };
}
