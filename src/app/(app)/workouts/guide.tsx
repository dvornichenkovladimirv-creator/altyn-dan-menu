import { GUIDES } from "@/lib/exercise-guide";
import { VIDEO } from "@/lib/exercise-video";

// Упражнения без движения: у них один кадр.
const STATIC = new Set(["plank"]);

// Как делать упражнение: картинка (если есть проверенная), шаги и частые ошибки.
export function ExerciseGuide({ name, open = false }: { name: string; open?: boolean }) {
  const guide = GUIDES[name];
  if (!guide) return null;
  return (
    <details className="mt-2 rounded-xl border border-line bg-background/60 p-3" open={open}>
      <summary className="cursor-pointer text-sm font-semibold text-accent">Как делать</summary>
      {guide.image && VIDEO.has(guide.image) && (
        <div className="art relative mt-3 aspect-[4/3] w-full overflow-hidden rounded-xl">
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            poster={`/exercises/${guide.image}.webp`}
            aria-label={`Видео: ${name}`}
            className="absolute inset-0 size-full object-cover"
          >
            <source src={`/exercises/${guide.image}.mp4`} type="video/mp4" />
          </video>
        </div>
      )}
      {guide.image && !VIDEO.has(guide.image) && (
        <div className="art relative mt-3 aspect-[4/3] w-full overflow-hidden rounded-xl" role="img" aria-label={`Анимация: ${name}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/exercises/${guide.image}.webp`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
          {!STATIC.has(guide.image) && (
            // Ещё два кадра — середина и конец движения; кадры плавно сменяют друг друга туда и обратно.
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/exercises/${guide.image}-m.webp`} alt="" loading="lazy" className="phase-m absolute inset-0 size-full object-cover" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/exercises/${guide.image}-b.webp`} alt="" loading="lazy" className="phase-b absolute inset-0 size-full object-cover" />
            </>
          )}
        </div>
      )}
      <ol className="mt-3 space-y-2 text-sm">
        {guide.steps.map((s, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">Частые ошибки</p>
      <ul className="mt-1 space-y-1 text-sm">
        {guide.mistakes.map((m, i) => <li key={i} className="flex gap-2"><span aria-hidden className="text-protein">✕</span><span>{m}</span></li>)}
      </ul>
      {guide.image && <p className="mt-2 text-xs text-muted">{VIDEO.has(guide.image) ? "Видео показывает движение." : "Анимация показывает три фазы движения."} Технику сверяйте с описанием.</p>}
    </details>
  );
}
