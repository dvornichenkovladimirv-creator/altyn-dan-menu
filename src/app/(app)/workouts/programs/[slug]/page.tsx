import Link from "next/link";
import { notFound } from "next/navigation";
import { findProgram } from "@/lib/programs";
import { startProgramDay } from "../../actions";
import { ExerciseGuide } from "../../guide";

export default async function ProgramPage({ params }: { params: Promise<{ slug: string }> }) {
  const program = findProgram((await params).slug);
  if (!program) notFound();

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-3">
        <Link href="/workouts" aria-label="Назад" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div>
          <h1 className="neon-text text-xl font-bold tracking-tight">{program.title}</h1>
          <p className="text-sm text-muted">{program.level} · {program.schedule}</p>
        </div>
      </header>
      <div className="card space-y-3 text-sm">
        <p>{program.description}</p>
        {program.video && <a href={program.video} target="_blank" rel="noreferrer" className="btn !bg-surface !text-accent border border-accent !shadow-none">Смотреть видео автора</a>}
        {program.source && <p className="text-xs text-muted">Схема взята из <a href={program.source} target="_blank" rel="noreferrer" className="underline underline-offset-4">разбора Men Today</a>.</p>}
      </div>

      {program.days.map((day, index) => (
        <section key={day.title} className="card">
          <h2 className="font-semibold">{day.title}</h2>
          {day.circuit && <p className="text-sm text-muted">{day.circuit.rounds} круга, отдых между кругами {day.circuit.rest} с</p>}
          <ul className="mt-2 divide-y divide-line">
            {day.items.map((item, i) => (
              <li key={i} className="py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{item.exercise}</span>
                  <span className="max-w-[55%] text-right text-sm text-muted">{item.plan}</span>
                </div>
                <ExerciseGuide name={item.exercise} />
              </li>
            ))}
          </ul>
          <form action={startProgramDay} className="mt-3">
            <input type="hidden" name="slug" value={program.slug} /><input type="hidden" name="day" value={index} />
            <button className="btn">Начать эту тренировку</button>
          </form>
        </section>
      ))}

      <p className="px-1 text-xs text-muted">
        Программы составлены по общим принципам тренировок и не учитывают травмы и болезни. При боли в суставах или спине остановитесь; при хронических заболеваниях сначала посоветуйтесь с врачом.
      </p>
    </div>
  );
}
