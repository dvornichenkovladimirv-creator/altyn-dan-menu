import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile, profileTargets } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { formatDay, isDay, shiftDay, today } from "@/lib/dates";
import { MEALS, MEAL_KEYS, fmt, type Meal } from "@/lib/meals";
import { daysWord, streak, waterGoal, type HabitKind } from "@/lib/habits";
import { deleteEntry, moveEntry, repeatYesterday, setEntryAmount, stepEntry } from "./diary-actions";
import { sleepFoodNote } from "@/lib/sleep-food";
import { amountOf, baseOf, portionsOf } from "@/lib/diary";
import { Art } from "@/components/hero";
import { mood } from "@/lib/mood";
import { Suspense } from "react";
import { EXTRAS, FIBER_MIN, SALT_MAX, showTotal, sumExtras } from "@/lib/extras";
import { WaterCard } from "@/components/water-card";
import { FoodNotes } from "@/components/food-notes";
import { PushHint } from "@/components/push-hint";
import { EnergyHint } from "@/components/energy-hint";
import { DAILY_SLUG, STREAK_TITLES, SWAP_SLUG, dailyStreak, findProgram, isSwapDay } from "@/lib/programs";
import { DailyAction } from "@/components/daily-action";
import { SupplementsToday } from "@/components/supplements-today";
import type { Supplement } from "@/lib/supplements";
import { STEP_GOAL, stepsByDay, stepsNote } from "@/lib/steps";
import { almaty, formatSleep, hhmm, isFreshBedtime, verdict as sleepVerdict } from "@/lib/sleep";
import { SleepForm } from "@/components/sleep-form";
import { Celebrate } from "@/components/celebrate";
import { Drink } from "@/components/drink";
import { CLIPS } from "@/lib/character-clips";
import { summarize } from "@/lib/week";
import { trend } from "@/lib/weight";
import { cancelBed, goToBed, wakeUp, toggleHabit } from "./today-actions";

type Entry = {
  id: number; meal: Meal; title: string; grams: number | null; servings: number | null; base_amount: number | null;
  kcal: number; protein: number; fat: number; carbs: number;
  fiber: number | null; sugar: number | null; salt: number | null;
};
type Habit = { id: number; title: string; kind: HabitKind; start_day: string; habit_marks: { day: string }[] };

const MACROS = [
  { key: "protein", label: "Белки", color: "bg-protein" },
  { key: "fat", label: "Жиры", color: "bg-fat" },
  { key: "carbs", label: "Углеводы", color: "bg-carbs" },
] as const;

const RING = 2 * Math.PI * 52;

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const sp = await searchParams;
  const now = today();
  const day = isDay(sp.day) ? sp.day : now;
  const isToday = day === now;

  const { profile } = await getProfile();
  const targets = profileTargets(profile);
  if (!profile || !targets) redirect("/profile");
  const { final } = targets;

  const supabase = await createClient();
  const weekStart = shiftDay(now, -6);
  const swap = isSwapDay(now), dailyTitle = findProgram(swap ? SWAP_SLUG : DAILY_SLUG)?.days[0]?.title ?? null;
  const [entriesRes, waterRes, habitsRes, prevRes, weekFood, weekWater, weekWorkouts, weekWeights, sleepRes, pendingRes, stepsRes, dailyRes, monthSleepRes, monthFoodRes, suppRes] = await Promise.all([
    supabase.from("diary_entries").select("id,meal,title,grams,servings,base_amount,kcal,protein,fat,carbs,fiber,sugar,salt").eq("day", day).order("id"),
    supabase.from("water_days").select("ml").eq("day", day).maybeSingle(),
    isToday ? supabase.from("habits").select("id,title,kind,start_day,habit_marks(day)").eq("archived", false).order("id") : Promise.resolve({ data: [] }),
    supabase.from("diary_entries").select("meal,title").eq("day", shiftDay(day, -1)).order("id"),
    isToday ? supabase.from("diary_entries").select("day,kcal").gte("day", weekStart).lte("day", now) : Promise.resolve({ data: [] }),
    isToday ? supabase.from("water_days").select("day,ml").gte("day", weekStart).lte("day", now) : Promise.resolve({ data: [] }),
    isToday ? supabase.from("workouts").select("id,workout_exercises!inner(workout_sets!inner(id))", { count: "exact", head: true }).gte("day", weekStart).lte("day", now) : Promise.resolve({ count: 0 }),
    isToday ? supabase.from("weight_entries").select("day,kg").gte("day", shiftDay(now, -45)).order("day") : Promise.resolve({ data: [] }),
    isToday ? supabase.from("sleep_entries").select("day,bed_time,wake_time,minutes,quality").lte("day", now).order("day", { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
    isToday ? supabase.from("sleep_pending").select("started_at").maybeSingle() : Promise.resolve({ data: null }),
    isToday ? supabase.from("step_records").select("day,steps").gte("day", weekStart).lte("day", now) : Promise.resolve({ data: [] }),
    isToday && dailyTitle ? supabase.from("workouts").select("id,day,title,workout_exercises!inner(workout_sets!inner(id))").in("title", STREAK_TITLES).gte("day", shiftDay(now, -120)).order("day", { ascending: false }) : Promise.resolve({ data: [] }),
    isToday ? supabase.from("sleep_entries").select("day,minutes").gte("day", shiftDay(now, -29)).lt("day", now) : Promise.resolve({ data: [] }),
    isToday ? supabase.from("diary_entries").select("day,kcal").gte("day", shiftDay(now, -29)).lt("day", now) : Promise.resolve({ data: [] }),
    isToday ? supabase.from("supplements").select("id,title,dose,slot,start_day,supplement_marks(day)").eq("archived", false).eq("supplement_marks.day", now).order("id") : Promise.resolve({ data: [] }),
  ]);
  const supplements = (suppRes.data ?? []) as unknown as Supplement[];
  // Сон и еда за 30 дней: для каждой записанной ночи — калории того же дня (сегодня не берём, день не закончен).
  const nights = (monthSleepRes.data ?? []) as { day: string; minutes: number }[];
  const kcalByDay = new Map<string, number>();
  for (const e of (monthFoodRes.data ?? []) as { day: string; kcal: number }[]) kcalByDay.set(e.day, (kcalByDay.get(e.day) ?? 0) + Number(e.kcal));
  const sleepFood = sleepFoodNote(nights.map((n) => ({ minutes: n.minutes, kcal: kcalByDay.get(n.day) ?? 0 })));
  const weekNights = nights.filter((n) => n.day >= weekStart);
  const sleepAvg = weekNights.length ? Math.round(weekNights.reduce((a, n) => a + n.minutes, 0) / weekNights.length) : null;
  const dailyRows = (dailyRes.data ?? []) as unknown as { id: number; day: string; title: string }[]; // только с записанными подходами
  const dailyDone = dailyRows.find((r) => r.day === now);
  const dailyDays = dailyStreak(dailyRows.map((r) => r.day), now, shiftDay);
  // Шаги приходят с часов; карточка появляется, когда есть хоть одна запись за неделю.
  const stepDays = stepsByDay((stepsRes.data ?? []) as { day: string; steps: number }[], Array.from({ length: 7 }, (_, i) => shiftDay(weekStart, i)));
  const stepsToday = stepDays[stepDays.length - 1]?.steps ?? 0;
  const hasSteps = stepDays.some((d) => d.steps > 0);
  const stepTop = Math.max(STEP_GOAL * 1.25, ...stepDays.map((d) => d.steps));
  const pendingAt = pendingRes.data?.started_at ? new Date(pendingRes.data.started_at as string) : null;
  const inBed = pendingAt && isFreshBedtime(pendingAt) ? almaty(pendingAt).time : null;
  const lastSleep = ((sleepRes.data ?? []) as { day: string; bed_time: string; wake_time: string; minutes: number; quality: number | null }[])[0];
  const sleep = lastSleep?.day === now ? lastSleep : null;
  const sleepNote = sleep ? sleepVerdict(sleep.minutes, sleep.quality) : null;
  const yesterday = (prevRes.data ?? []) as { meal: Meal; title: string }[];

  // Сводка за 7 дней: калории по дням, вода, тренировки и изменение сглаженного веса.
  const weekDays = Array.from({ length: 7 }, (_, i) => shiftDay(weekStart, i)).map((d) => ({
    day: d,
    kcal: Math.round(((weekFood.data ?? []) as { day: string; kcal: number }[]).filter((e) => e.day === d).reduce((a, e) => a + Number(e.kcal), 0)),
    water: ((weekWater.data ?? []) as { day: string; ml: number }[]).find((w) => w.day === d)?.ml ?? 0,
  }));
  const weightPoints = ((weekWeights.data ?? []) as { day: string; kg: number }[]).map((w) => ({ day: w.day, kg: Number(w.kg) }));
  const smooth = trend(weightPoints);
  const before = weightPoints.map((p, i) => ({ p, i })).filter((x) => x.p.day <= weekStart).pop();
  const weightChange = weightPoints.length >= 2 && before && weightPoints[weightPoints.length - 1].day > weekStart
    ? Math.round((smooth[smooth.length - 1] - smooth[before.i]) * 10) / 10 : null;
  // Сегодняшний день ещё не закончен, поэтому в средние он не входит (на графике он есть).
  const week = isToday ? summarize(weekDays.filter((d) => d.day !== now), final.kcal, (weekWorkouts as { count: number | null }).count ?? 0, weightChange, profile.goal!) : null;
  const weekMax = Math.max(final.kcal * 1.25, ...weekDays.map((d) => d.kcal));
  const entries = (entriesRes.data ?? []) as Entry[];
  const habits = (habitsRes.data ?? []) as unknown as Habit[];

  const sum = (k: "kcal" | "protein" | "fat" | "carbs", list = entries) => list.reduce((a, e) => a + Number(e[k]), 0);
  const eaten = Math.round(sum("kcal"));
  const left = final.kcal - eaten;
  const face = mood(eaten, final.kcal, isToday);
  const extra = sumExtras(entries);
  const share = Math.min(1, eaten / final.kcal);

  const water = waterRes.data?.ml ?? 0;
  const goal = waterGoal(profile.weight_kg != null ? Number(profile.weight_kg) : null);

  return (
    <div className="space-y-4">
      <header className="rise flex items-center justify-between gap-2">
        <Link href={`/?day=${shiftDay(day, -1)}`} aria-label="Предыдущий день" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <div className="text-center">
          <h1 className="text-lg font-bold tracking-tight">{isToday ? (profile.name ? `Привет, ${profile.name}` : "Сегодня") : formatDay(day)}</h1>
          {isToday ? <p className="text-sm text-muted">{formatDay(day)}</p>
            : <Link href="/" className="text-sm font-medium text-accent">Вернуться к сегодня</Link>}
        </div>
        <Link href={`/?day=${shiftDay(day, 1)}`} aria-label="Следующий день" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">›</Link>
      </header>

      <section className="card">
        <div className="flex items-center gap-4">
          <div className="relative size-32 shrink-0" role="progressbar" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Калории за день">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90">
              <circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" strokeWidth="11" />
              <circle cx="60" cy="60" r="52" fill="none" stroke={left < 0 ? "var(--protein)" : "var(--accent)"} strokeWidth="11" strokeLinecap="round"
                strokeDasharray={RING} strokeDashoffset={RING * (1 - share)} className="ring neon-glow" style={{ "--ring-len": RING } as React.CSSProperties} />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="neon-text text-2xl font-bold leading-none tracking-tight">{fmt(Math.abs(left))}</p>
                <p className="mt-1 text-[11px] leading-tight text-muted">{left >= 0 ? "ккал осталось" : "ккал перебор"}</p>
              </div>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">Съедено</p>
            <p className="text-2xl font-bold tracking-tight">{fmt(eaten)} <span className="text-sm font-medium text-muted">из {fmt(final.kcal)} ккал</span></p>
            <dl className="mt-2 space-y-1.5">
              {MACROS.map((m) => {
                const v = sum(m.key);
                return (
                  <div key={m.key}>
                    <div className="flex justify-between text-xs"><dt className="text-muted">{m.label}</dt><dd><b>{fmt(v)}</b><span className="text-muted"> / {final[m.key]} г</span></dd></div>
                    <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-line">
                      <div className={`bar h-full rounded-full ${m.color}`} style={{ width: `${Math.min(100, (v / final[m.key]) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
        {entries.length > 0 && (
          <details className="mt-3 border-t border-line pt-3">
            <summary className="grid cursor-pointer list-none grid-cols-3 gap-2 text-center">
              {EXTRAS.map(({ key, label }) => (
                <span key={key}><b className="block text-sm">{showTotal(key, extra[key])}</b><span className="text-xs text-muted">{label}</span></span>
              ))}
            </summary>
            <p className="mt-2 text-xs text-muted">Ориентиры ВОЗ для взрослых: клетчатки не меньше {FIBER_MIN} г, соли меньше {SALT_MAX} г в день. Сахар здесь весь, вместе с фруктами и молоком. «От» — часть данных неизвестна; соль, добавленную при готовке, приложение не видит — её можно записать продуктом «Соль».</p>
          </details>
        )}
        <div className="mt-3 flex items-center gap-3 border-t border-line pt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/mood/${face.image}.webp`} alt="" width={48} height={48} className="size-12 shrink-0 rounded-full object-cover ring-1 ring-accent/50" />
          <p className="text-sm">{face.text}</p>
        </div>
      </section>
      {/* Пока нет ролика «пьёт воду», показываем прежнюю анимацию из трёх кадров. */}
      {isToday && !CLIPS.has("water") && <Drink />}
      {isToday && <Celebrate id={`water:${day}`} active={water >= goal} label="Норма воды выпита!" />}
      {isToday && <Celebrate id={`kcal:${day}`} active={eaten >= final.kcal * 0.93 && eaten <= final.kcal * 1.07} label="Калории в норме!" />}

      {isToday && <FoodNotes />}
      {isToday && <PushHint />}
      {isToday && <Suspense fallback={null}><EnergyHint profile={profile} /></Suspense>}

      {isToday && dailyTitle && (
        <section className="card daily flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold text-accent">{swap && !dailyDone ? "Сегодня вместо ежедневной" : "Моя ежедневная"}</h2>
            <p className="text-sm">{dailyDone?.title ?? dailyTitle} · {dailyDays > 0 ? `${dailyDays} ${daysWord(dailyDays)} подряд` : "серия не начата"}</p>
          </div>
          <DailyAction done={dailyDone} swap={swap} className="shrink-0 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent" />
        </section>
      )}

      <WaterCard day={day} isToday={isToday} ml={water} goal={goal}><Art name="water" className="size-14 rounded-xl" size={56} /></WaterCard>

      {supplements.length > 0 && (
        <section className="card">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="font-semibold">Витамины</h2>
            <Link href="/vitamins" className="shrink-0 py-1 text-sm font-semibold text-accent">Все</Link>
          </div>
          <SupplementsToday list={supplements} day={now} />
        </section>
      )}

      {isToday && (
        <section className="card rise-3">
          <div className="flex items-center gap-3">
            <Art name="habits" className="size-14 rounded-xl" size={56} />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Привычки</h2>
              <p className="text-sm text-muted">{habits.length ? "Отметьте сегодняшний день" : "Выработать полезное или бросить вредное"}</p>
            </div>
            <Link href="/habits" className="shrink-0 py-1 text-sm font-semibold text-accent">{habits.length ? "Все" : "Добавить"}</Link>
          </div>
          {habits.length > 0 && (
            <ul className="mt-2 divide-y divide-line">
              {habits.map((h) => {
                const marks = h.habit_marks.map((m) => m.day);
                const marked = marks.includes(now);
                const n = streak(h.kind, marks, now, h.start_day);
                return (
                  <li key={h.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{h.title}</p>
                      <p className="text-xs text-muted">{n} {daysWord(n)} {h.kind === "build" ? "подряд" : "без срыва"}</p>
                    </div>
                    <form action={toggleHabit}>
                      <input type="hidden" name="id" value={h.id} />
                      <button aria-pressed={marked} aria-label={h.kind === "build" ? `Отметить: ${h.title}` : `Срыв: ${h.title}`}
                        className={`grid size-10 place-items-center rounded-full border-2 text-lg font-bold ${marked ? (h.kind === "build" ? "pop border-accent bg-accent text-on-accent" : "pop border-protein bg-protein text-white") : "border-line text-muted"}`}>
                        {h.kind === "build" ? "✓" : "✕"}
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {isToday && (
        <section className="card">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/sleep/${sleepNote ? sleepNote.image : "night"}.webp`} alt="" width={56} height={56} className="art size-14 shrink-0 rounded-xl object-cover" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Сон</h2>
              {sleep ? (
                <p className="text-sm text-muted"><b className="text-foreground">{formatSleep(sleep.minutes)}</b> · {hhmm(sleep.bed_time)} → {hhmm(sleep.wake_time)}</p>
              ) : <p className="text-sm text-muted">Как спалось этой ночью?</p>}
            </div>
            <Link href="/sleep" className="shrink-0 py-1 text-sm font-semibold text-accent">История</Link>
          </div>
          {sleepNote && <p className="mt-2 text-sm">{sleepNote.text}</p>}
          {inBed ? (
            <div className="mt-3 space-y-2">
              <p className="text-sm">Вы легли в <b>{inBed}</b>. Утром нажмите «Проснулся» — время посчитается само.</p>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <form action={wakeUp} data-clip="sleep-up"><button className="btn">Проснулся</button></form>
                <form action={cancelBed}><button className="h-full rounded-xl border border-line bg-surface px-4 text-sm font-medium text-muted">Отмена</button></form>
              </div>
            </div>
          ) : (
            <form action={goToBed} data-clip="sleep-down" className="mt-3">
              <button className={sleep ? "btn !bg-surface !text-accent border border-line !shadow-none" : "btn"}>Ложусь</button>
            </form>
          )}
          <details className="mt-2">
            <summary className="cursor-pointer text-sm font-semibold text-accent">{sleep ? "Изменить запись за сегодня" : "Ввести время вручную"}</summary>
            <div className="mt-3">
              <SleepForm day={now} bed={hhmm(sleep?.bed_time ?? lastSleep?.bed_time ?? "23:00")} wake={hhmm(sleep?.wake_time ?? lastSleep?.wake_time ?? "07:00")}
                quality={sleep?.quality ?? null} submit={sleep ? "Сохранить изменения" : "Записать сон"} />
            </div>
          </details>
        </section>
      )}

      {hasSteps && (
        <section className="card">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Шаги</h2>
            <p className="text-sm text-muted">с часов</p>
          </div>
          <p className="mt-1"><b className="display text-2xl">{fmt(stepsToday)}</b> <span className="text-sm text-muted">из {fmt(STEP_GOAL)} сегодня</span></p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="bar h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (stepsToday / STEP_GOAL) * 100)}%` }} />
          </div>
          <p className="mt-2 text-sm">{stepsNote(stepsToday)}</p>
          <ol className="relative mt-3 flex h-14 items-end gap-1.5" aria-label="Шаги по дням за 7 дней">
            <span aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted/60" style={{ bottom: `${(STEP_GOAL / stepTop) * 100}%` }} />
            {stepDays.map((d) => (
              <li key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${formatDay(d.day)}: ${fmt(d.steps)}`}>
                {d.steps > 0 && <span className="bar block rounded-t-md bg-accent" style={{ height: `${Math.max(4, (d.steps / stepTop) * 100)}%`, transformOrigin: "bottom" }} />}
                <span className="sr-only">{formatDay(d.day)}: {fmt(d.steps)} шагов</span>
              </li>
            ))}
          </ol>
          <p className="mt-1 text-[11px] text-muted">Пунктир — ориентир {fmt(STEP_GOAL)} шагов. Это общее правило, а не медицинская норма.</p>
        </section>
      )}
      {isToday && hasSteps && <Celebrate id={`steps:${day}`} active={stepsToday >= STEP_GOAL} label="Шаги на сегодня пройдены!" />}

      {week && (
        <section className="card">
          <h2 className="font-semibold">Неделя</h2>
          <p className="mt-1 text-sm">{week.verdict}</p>
          {(sleepAvg != null || sleepFood) && (
            <p className="mt-1 text-sm text-muted">
              {sleepAvg != null ? `Сон в среднем ${formatSleep(sleepAvg)} за ночь. ` : ""}{sleepFood ?? ""}
            </p>
          )}
          <ol className="relative mt-3 flex h-20 items-end gap-1.5" aria-label="Калории по дням за 7 дней">
            <span aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted/60" style={{ bottom: `${(final.kcal / weekMax) * 100}%` }} />
            {weekDays.map((d) => (
              <li key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${formatDay(d.day)}: ${fmt(d.kcal)} ккал`}>
                <span className={`bar block rounded-t-md ${d.kcal > final.kcal * 1.07 ? "bg-protein" : "bg-accent"} ${d.kcal === 0 ? "opacity-0" : ""}`} style={{ height: `${Math.max(3, (d.kcal / weekMax) * 100)}%`, transformOrigin: "bottom" }} />
                <span className="sr-only">{formatDay(d.day)}: {fmt(d.kcal)} ккал</span>
              </li>
            ))}
          </ol>
          <ol aria-hidden className="mt-1 flex gap-1.5 text-center text-[10px] text-muted">
            {weekDays.map((d) => <li key={d.day} className="flex-1">{new Intl.DateTimeFormat("ru-RU", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d.day}T00:00:00Z`))}</li>)}
          </ol>
          <p className="mt-1 text-[11px] text-muted">Пунктир — норма {fmt(final.kcal)} ккал</p>
          <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
            <div><dd className="font-semibold">{week.avgKcal != null ? fmt(week.avgKcal) : "—"}</dd><dt className="text-[11px] text-muted">ккал в день</dt></div>
            <div><dd className="font-semibold">{week.avgWater != null ? `${fmt(week.avgWater / 1000, 1)} л` : "—"}</dd><dt className="text-[11px] text-muted">воды в день</dt></div>
            <div><dd className="font-semibold">{week.workouts}</dd><dt className="text-[11px] text-muted">тренировок</dt></div>
            <div><dd className="font-semibold">{week.weightChange != null ? `${week.weightChange > 0 ? "+" : week.weightChange < 0 ? "−" : ""}${fmt(Math.abs(week.weightChange), 1)} кг` : "—"}</dd><dt className="text-[11px] text-muted">вес</dt></div>
          </dl>
        </section>
      )}

      {MEAL_KEYS.map((meal) => {
        const list = entries.filter((e) => e.meal === meal);
        const before = yesterday.filter((e) => e.meal === meal);
        return (
          <section key={meal} className="card">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">{MEALS[meal]}</h2>
              {list.length > 0 && <p className="text-sm text-muted">{fmt(sum("kcal", list))} ккал</p>}
            </div>
            {list.length > 0 && (
              <ul className="mt-2 divide-y divide-line">
                {list.map((e) => (
                  <li key={e.id} className="py-2.5">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{e.title}</p>
                        <p className="text-sm text-muted">
                          {e.grams != null ? `${fmt(Number(e.grams))} г` : `${fmt(Number(e.servings), 2)} порц.`}
                          {e.grams != null && portionsOf(e) !== 1 ? ` (×${fmt(portionsOf(e), 2)})` : ""} · Б {fmt(Number(e.protein))} · Ж {fmt(Number(e.fat))} · У {fmt(Number(e.carbs))}
                        </p>
                      </div>
                      <p className="font-semibold tabular-nums">{fmt(Number(e.kcal))}</p>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <form action={stepEntry} className="flex items-center overflow-hidden rounded-full border border-line">
                        <input type="hidden" name="id" value={e.id} />
                        <button name="dir" value="-1" disabled={amountOf(e) <= baseOf(e) * 1.25} aria-label={`Убавить порцию: ${e.title}`} className="grid h-9 w-10 place-items-center text-lg text-muted disabled:opacity-30">−</button>
                        <span className="min-w-8 text-center text-sm font-semibold tabular-nums" aria-label="Порций">{fmt(portionsOf(e), 2)}</span>
                        <button name="dir" value="1" aria-label={`Добавить порцию: ${e.title}`} className="grid h-9 w-10 place-items-center text-lg text-accent">+</button>
                      </form>
                      <form action={setEntryAmount} className="flex items-center gap-1.5">
                        <input type="hidden" name="id" value={e.id} />
                        <input key={`${e.id}:${amountOf(e)}`} name="amount" inputMode="decimal" defaultValue={amountOf(e)} aria-label={e.grams != null ? `Граммы: ${e.title}` : `Порции: ${e.title}`}
                          className="h-9 w-16 rounded-full border border-line bg-surface px-2 text-center text-sm outline-none focus:border-accent" />
                        <span className="text-sm text-muted">{e.grams != null ? "г" : "порц."}</span>
                        <button className="h-9 rounded-full border border-line px-3 text-sm font-medium text-accent">ОК</button>
                      </form>
                      <form action={deleteEntry} className="ml-auto">
                        <input type="hidden" name="id" value={e.id} />
                        <button aria-label={`Удалить: ${e.title}`} className="grid size-9 place-items-center rounded-full text-xl text-muted">×</button>
                      </form>
                    </div>
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-muted">Перенести в другой приём пищи</summary>
                      <form action={moveEntry} className="mt-1.5 flex flex-wrap gap-1.5">
                        <input type="hidden" name="id" value={e.id} />
                        {MEAL_KEYS.filter((m) => m !== meal).map((m) => (
                          <button key={m} name="meal" value={m} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-accent">{MEALS[m]}</button>
                        ))}
                      </form>
                    </details>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex items-center justify-between gap-3">
              <Link href={`/add?meal=${meal}&day=${day}`} className="py-1 font-semibold text-accent">+ Добавить</Link>
              {list.length > 1 && (
                <Link href={`/recipes/edit?day=${day}&meal=${meal}`} className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-accent">Сохранить как блюдо</Link>
              )}
              {list.length === 0 && before.length > 0 && (
                <form action={repeatYesterday}>
                  <input type="hidden" name="day" value={day} /><input type="hidden" name="meal" value={meal} />
                  <button className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-accent" title={before.map((e) => e.title).join(", ")}>
                    Как вчера ({before.length})
                  </button>
                </form>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
