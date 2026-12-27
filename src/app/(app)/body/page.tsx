import { createClient } from "@/lib/supabase/server";
import { getProfile, toBody } from "@/lib/profile";
import { loadEnergy } from "@/lib/energy-data";
import { kcalForRate } from "@/lib/nutrition";
import { GoalCard } from "./goal";
import { formatDay, shiftDay, today } from "@/lib/dates";
import { changeOver, trend, weeklyRate, weeksToTarget } from "@/lib/weight";
import { WeightChart } from "./weight-chart";
import { MeasureForm, PhotoUpload, TargetForm, WeightForm } from "./forms";
import { MEASURES } from "./measures";
import { deletePhoto, deleteWeight } from "./actions";
import { BodyTabs } from "./tabs";
import { Compare, type Shot } from "./compare";
import { Hero } from "@/components/hero";
import { AvatarCard } from "@/components/avatar-card";

type Measure = Record<(typeof MEASURES)[number][0], number | null> & { day: string; body_fat_estimated: boolean };
const kg = (n: number) => n.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signed = (n: number, unit: string) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${kg(Math.abs(n))} ${unit}`;
const short = (day: string) =>
  new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export default async function BodyPage() {
  const supabase = await createClient();
  const now = today();
  const [{ profile }, weights, measures, photos] = await Promise.all([
    getProfile(),
    supabase.from("weight_entries").select("id,day,kg").order("day").limit(400),
    supabase.from("measurements").select("day,neck_cm,chest_cm,waist_cm,hips_cm,thigh_cm,biceps_cm,body_fat_pct,body_fat_estimated").order("day", { ascending: false }).limit(60),
    supabase.from("progress_photos").select("id,day,path").order("day", { ascending: false }).order("id", { ascending: false }).limit(60),
  ]);

  const points = (weights.data ?? []).map((w) => ({ id: w.id as number, day: w.day as string, kg: Number(w.kg) }));
  const smooth = trend(points);
  const chart = points.map((p, i) => ({ day: p.day, kg: p.kg, trend: Math.round(smooth[i] * 10) / 10 }));
  const last = points[points.length - 1];
  const target = profile?.target_weight_kg ?? null;
  const targetKg = target != null ? Number(target) : null;
  const rate = weeklyRate(points);
  const weeks = last && targetKg != null ? weeksToTarget(smooth[smooth.length - 1], targetKg, rate) : null;
  const plan = targetKg != null && profile?.target_date && profile.goal_start_day && profile.goal_start_kg != null
    ? { startDay: profile.goal_start_day, startKg: Number(profile.goal_start_kg), targetDay: profile.target_date, targetKg } : null;
  // Калории под нужный темп считаем от расхода по факту, а пока его нет — от формулы.
  const energy = plan ? await loadEnergy(profile) : null;
  const tdee = energy ? (energy.energy.status === "ready" ? energy.energy.tdee : energy.formula) : null;
  const sex = toBody(profile)?.sex;
  const week = changeOver(points, 7), month = changeOver(points, 30);

  const rows = (measures.data ?? []) as Measure[];
  const latestOf = (key: keyof Measure) => {
    const found = rows.filter((r) => r[key] != null);
    return { now: found[0], before: found[1] };
  };

  const photoRows = photos.data ?? [];
  const signedUrls = photoRows.length
    ? (await supabase.storage.from("progress").createSignedUrls(photoRows.map((p) => p.path as string), 3600)).data ?? []
    : [];

  // Для сравнения подписываем фото весом, если рядом с датой (до недели) было взвешивание.
  const shots: Shot[] = photoRows.flatMap((p, i) => {
    const url = signedUrls[i]?.signedUrl, day = p.day as string;
    if (!url) return [];
    const gap = (x: { day: string }) => Math.abs(Date.parse(x.day) - Date.parse(day)) / 86_400_000;
    const near = points.filter((x) => gap(x) <= 7).sort((a, b) => gap(a) - gap(b))[0];
    return [{ id: p.id as number, day, label: new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`)), url, kg: near ? `${kg(near.kg)} кг` : null }];
  });

  return (
    <div className="space-y-4">
      <Hero art="body" title="Тело" subtitle="Вес, замеры и фото прогресса" />
      <BodyTabs active="body" />

      <AvatarCard />

      <section className="card">
        <h2 className="font-semibold">Вес</h2>
        {last ? (
          <>
            <p className="mt-1 text-4xl font-bold tracking-tight">{kg(last.kg)} <span className="text-base font-medium text-muted">кг · {last.day === now ? "сегодня" : short(last.day)}</span></p>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
              <div><dt className="text-muted">За 7 дней</dt><dd className="font-semibold">{week != null ? signed(week, "кг") : "—"}</dd></div>
              <div><dt className="text-muted">За 30 дней</dt><dd className="font-semibold">{month != null ? signed(month, "кг") : "—"}</dd></div>
              <div><dt className="text-muted">Темп</dt><dd className="font-semibold">{rate != null ? `${signed(Math.round(rate * 10) / 10, "кг")}/нед` : "—"}</dd></div>
            </dl>
            {chart.length >= 2 && <div className="mt-3"><WeightChart points={chart} target={targetKg} /></div>}
            {chart.length < 2 && <p className="mt-3 text-sm text-muted">График появится после второго взвешивания.</p>}
            {targetKg != null && !plan && (
              <p className="mt-3 rounded-xl bg-accent-soft p-3 text-sm">
                {weeks === 0 ? `Цель ${kg(targetKg)} кг достигнута.`
                  : weeks != null ? `До цели ${kg(targetKg)} кг при текущем темпе — около ${weeks} нед. Это прогноз по последним 4 неделям, а не обещание.`
                  : rate == null ? `Цель ${kg(targetKg)} кг. Прогноз появится, когда наберётся хотя бы 3 взвешивания за неделю и больше.`
                  : `Цель ${kg(targetKg)} кг. Сейчас вес не движется к цели, поэтому прогноза нет.`}
              </p>
            )}
          </>
        ) : (
          <p className="mt-1 text-sm text-muted">Запишите первое взвешивание. Лучше взвешиваться утром, натощак — так цифры сопоставимы.</p>
        )}
        <WeightForm key={points.length + (last?.kg ?? 0)} day={now} lastKg={last ? kg(last.kg) : "например, 80,5"} />
        <TargetForm key={`t${targetKg}:${profile?.target_date ?? ""}`} target={targetKg != null ? String(targetKg).replace(".", ",") : ""} date={profile?.target_date ?? ""} min={shiftDay(now, 7)} />
      </section>

      {plan && last && (
        <GoalCard plan={plan} today={now} smooth={points.map((p, i) => ({ day: p.day, kg: smooth[i] }))} norm={energy?.current ?? null}
          needKcal={tdee != null && sex ? (rate) => kcalForRate(tdee, rate, sex) : null} />
      )}

      {points.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer font-semibold">Все взвешивания <span className="font-normal text-muted">({points.length})</span></summary>
          <ul className="mt-2 divide-y divide-line">
            {[...points].reverse().slice(0, 60).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                <span>{formatDay(p.day)}</span>
                <span className="flex items-center gap-2">
                  <b className="tabular-nums">{kg(p.kg)} кг</b>
                  <form action={deleteWeight}>
                    <input type="hidden" name="id" value={p.id} />
                    <button aria-label={`Удалить взвешивание за ${short(p.day)}`} className="grid size-9 place-items-center rounded-full text-xl text-muted">×</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <section className="card">
        <h2 className="font-semibold">Замеры</h2>
        {rows.length > 0 ? (
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3">
            {MEASURES.map(([key, label, unit]) => {
              const { now: cur, before } = latestOf(key);
              if (!cur) return null;
              const delta = before ? Math.round((Number(cur[key]) - Number(before[key])) * 10) / 10 : null;
              return (
                <div key={key}>
                  <dt className="text-sm text-muted">{label}{key === "body_fat_pct" && cur.body_fat_estimated ? " · расчёт" : ""}</dt>
                  <dd className="font-semibold">{kg(Number(cur[key]))} {unit}
                    {delta != null && delta !== 0 && <span className="ml-1.5 text-sm font-normal text-muted">{signed(delta, unit)}</span>}
                  </dd>
                  <dd className="text-xs text-muted">{short(cur.day)}</dd>
                </div>
              );
            })}
          </dl>
        ) : (
          <p className="mt-1 text-sm text-muted">Вес не показывает всей картины: талия часто уходит раньше килограммов. Достаточно мерить раз в 2 недели.</p>
        )}
        <details className="mt-3" open={rows.length === 0}>
          <summary className="cursor-pointer font-semibold text-accent">Записать замеры</summary>
          <MeasureForm key={rows.length + (rows[0]?.day ?? "")} day={now} />
        </details>
      </section>

      {shots.length > 1 && <Compare shots={shots} />}

      <section className="card">
        <h2 className="font-semibold">Фото прогресса</h2>
        <p className="text-sm text-muted">Видны только вам. Снимайте в одном месте и при одном свете — так изменения заметнее.</p>
        {photoRows.length > 0 && (
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {photoRows.map((p, i) => (
              <li key={p.id} className="relative overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={signedUrls[i]?.signedUrl ?? ""} alt={`Фото за ${short(p.day as string)}`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                <p className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1 text-center text-[11px] text-white">{short(p.day as string)}</p>
                <form action={deletePhoto} className="absolute right-1 top-1">
                  <input type="hidden" name="id" value={p.id} />
                  <button aria-label={`Удалить фото за ${short(p.day as string)}`} className="grid size-7 place-items-center rounded-full bg-black/55 text-white">×</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <PhotoUpload day={now} />
      </section>
    </div>
  );
}
