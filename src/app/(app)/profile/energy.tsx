import { fmt } from "@/lib/meals";
import { NEED } from "@/lib/energy";
import type { EnergyView } from "@/lib/energy-data";
import { applyRealNorm } from "./actions";

// Норма калорий по факту: что показал дневник вместе с весами, и кнопка принять это число.
export function EnergyCard({ view }: { view: EnergyView }) {
  const { energy, formula, suggested, current, goal } = view;
  return (
    <section id="energy" className="card space-y-3">
      <div>
        <h2 className="font-semibold">Норма по факту</h2>
        <p className="text-sm text-muted">Сравниваю, сколько вы съели и как менялся вес, — так виден ваш настоящий расход, а не средний по формуле.</p>
      </div>

      {energy.status === "collecting" && (
        <>
          <ul className="space-y-2 text-sm">
            <Step done={energy.weighings >= NEED.weighings} text={`Взвешивания: ${energy.weighings} из ${NEED.weighings}`} />
            <Step done={energy.span >= NEED.span} text={`Дней между первым и последним взвешиванием: ${energy.span} из ${NEED.span}`} />
            <Step done={energy.fullDays >= energy.needDays} text={`Дней с полностью записанной едой: ${energy.fullDays} из ${energy.needDays}`} />
          </ul>
          <p className="text-xs text-muted">Считаю за последние четыре недели. День засчитывается, если еда записана целиком, а не один приём.</p>
        </>
      )}

      {energy.status === "odd" && (
        <p className="text-sm">Получилось {fmt(energy.tdee)} ккал в день — это не похоже на правду при вашем росте и весе. Чаще всего причина в том, что часть еды не записана. Норму не меняю.</p>
      )}

      {energy.status === "ready" && suggested != null && (
        <>
          <dl className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl border border-accent p-3"><dd className="display text-xl">{fmt(energy.tdee)}</dd><dt className="text-xs text-muted">расход по факту, ккал</dt></div>
            <div className="rounded-xl border border-line p-3"><dd className="display text-xl">{fmt(formula)}</dd><dt className="text-xs text-muted">по формуле, ккал</dt></div>
          </dl>
          <p className="text-sm">
            Записано дней: {energy.days}. В среднем вы ели {fmt(energy.avgKcal)} ккал, вес {Math.abs(energy.ratePerWeek) < 0.05 ? "не менялся" : `${energy.ratePerWeek < 0 ? "снижался" : "рос"} на ${fmt(Math.abs(energy.ratePerWeek), 2)} кг в неделю`}.
          </p>
          {suggested === current ? (
            <p className="text-sm text-accent">Ваша норма {fmt(current)} ккал уже соответствует этим данным.</p>
          ) : (
            <form action={applyRealNorm}>
              {goal?.kcal != null && <p className="mb-2 text-sm">{goal.state === "done" ? "Цель достигнута, поэтому норма — для удержания веса." : "Норма рассчитана так, чтобы успеть к сроку вашей цели."}</p>}
              <button className="btn">Поставить норму {fmt(suggested)} ккал</button>
              <p className="mt-1.5 text-xs text-muted">Сейчас {fmt(current)} ккал. Число запишется в поле «Калории» вручную — очистите его в профиле, чтобы вернуться к формуле.</p>
            </form>
          )}
          <p className="text-xs text-muted">Это оценка: забытые перекусы занижают расход, а в первые недели диеты вместе с жиром уходит вода и расход выглядит больше настоящего.</p>
        </>
      )}
    </section>
  );
}

function Step({ done, text }: { done: boolean; text: string }) {
  return <li className="flex items-center gap-2"><span aria-hidden className={done ? "text-accent" : "text-muted"}>{done ? "✓" : "○"}</span><span className={done ? "" : "text-muted"}>{text}</span></li>;
}
