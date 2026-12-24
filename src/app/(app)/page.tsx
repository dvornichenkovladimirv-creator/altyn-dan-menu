import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile, profileTargets } from "@/lib/profile";
import { GOAL } from "@/lib/nutrition";

const MACROS = [
  { key: "protein", label: "Белки", color: "bg-protein", kcalPerG: 4 },
  { key: "fat", label: "Жиры", color: "bg-fat", kcalPerG: 9 },
  { key: "carbs", label: "Углеводы", color: "bg-carbs", kcalPerG: 4 },
] as const;

export default async function TodayPage() {
  const { profile } = await getProfile();
  const targets = profileTargets(profile);
  if (!profile || !targets) redirect("/profile");

  const { final, calc, manual } = targets;
  const macroKcal = MACROS.map((m) => final[m.key] * m.kcalPerG);
  const total = macroKcal.reduce((a, b) => a + b, 0) || 1;
  const today = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Almaty" }).format(new Date());

  return (
    <div className="space-y-4">
      <header>
        <p className="text-sm text-muted first-letter:uppercase">{today}</p>
        <h1 className="text-2xl font-bold tracking-tight">
          {profile.name ? `Здравствуйте, ${profile.name}` : "Сегодня"}
        </h1>
      </header>

      <section className="card">
        <p className="text-sm text-muted">Норма на день · {GOAL[profile.goal!].label.toLowerCase()}</p>
        <p className="mt-1 text-5xl font-bold tracking-tight">
          {final.kcal.toLocaleString("ru-RU")} <span className="text-lg font-medium text-muted">ккал</span>
        </p>

        <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-line" aria-hidden>
          {MACROS.map((m, i) => (
            <div key={m.key} className={m.color} style={{ width: `${(macroKcal[i] / total) * 100}%` }} />
          ))}
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-2">
          {MACROS.map((m, i) => (
            <div key={m.key}>
              <dt className="flex items-center gap-1.5 text-sm text-muted">
                <span className={`size-2 rounded-full ${m.color}`} />
                {m.label}
              </dt>
              <dd className="mt-0.5 text-xl font-semibold">
                {final[m.key]} <span className="text-sm font-normal text-muted">г</span>
              </dd>
              <dd className="text-xs text-muted">{Math.round((macroKcal[i] / total) * 100)}% калорий</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card text-sm">
        <h2 className="font-semibold">Как посчитано</h2>
        <dl className="mt-2 space-y-1.5 text-muted">
          <div className="flex justify-between"><dt>Основной обмен</dt><dd>{calc.bmr.toLocaleString("ru-RU")} ккал</dd></div>
          <div className="flex justify-between"><dt>Расход с учётом активности</dt><dd>{calc.tdee.toLocaleString("ru-RU")} ккал</dd></div>
          <div className="flex justify-between"><dt>Норма под цель</dt><dd>{calc.kcal.toLocaleString("ru-RU")} ккал</dd></div>
        </dl>
        {manual && <p className="mt-3 rounded-xl bg-accent-soft p-3">Часть значений задана вручную в профиле.</p>}
        <Link href="/profile" className="mt-3 inline-block font-semibold text-accent">Изменить данные</Link>
      </section>
    </div>
  );
}
