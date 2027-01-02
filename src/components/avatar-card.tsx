import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { shiftDay, today } from "@/lib/dates";
import { avatar, TRAINED } from "@/lib/avatar";
import { LevelUp } from "./level-up";

// Карточка с персонажем: телосложение по последним замерам (или весу и росту) и тренировкам за 4 недели.
// focus="sport" — на экране тренировок показываем счётчик тренировок вместо подсказки про жир.
export async function AvatarCard({ focus = "body" }: { focus?: "body" | "sport" }) {
  const supabase = await createClient();
  const now = today();
  const [{ profile }, weight, fat, trained] = await Promise.all([
    getProfile(),
    supabase.from("weight_entries").select("kg").order("day", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("measurements").select("body_fat_pct").not("body_fat_pct", "is", null).order("day", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("workouts").select("id,workout_exercises!inner(workout_sets!inner(id))", { count: "exact", head: true }).gte("day", shiftDay(now, -27)).lte("day", now),
  ]);
  // Картинки нарисованы для мужского телосложения; для женского персонажа пока нет.
  if (profile?.sex !== "male") return null;
  const count = trained.count ?? 0;
  const hero = avatar({
    bodyFat: fat.data?.body_fat_pct != null ? Number(fat.data.body_fat_pct) : null,
    weightKg: weight.data?.kg != null ? Number(weight.data.kg) : profile.weight_kg != null ? Number(profile.weight_kg) : null,
    heightCm: profile.height_cm != null ? Number(profile.height_cm) : null,
    workouts28: count,
  });
  if (!hero) return null;

  return (
    <section className="card flex items-center gap-4 overflow-hidden">
      <LevelUp fat={hero.fat} muscle={hero.muscle} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={hero.image} alt="Персонаж с вашим текущим телосложением" width={128} height={192} className="avatar h-48 w-32 shrink-0 rounded-2xl object-cover" />
      <div className="min-w-0 space-y-2">
        <h2 className="font-semibold">Ваш персонаж</h2>
        {focus === "sport" ? (
          <>
            <ol className="flex gap-1" aria-label={`Тренировок за 4 недели: ${count} из ${TRAINED}`}>
              {Array.from({ length: TRAINED }, (_, i) => <li key={i} className={`h-1.5 flex-1 rounded-full ${i < count ? "bg-accent neon-glow" : "bg-line"}`} />)}
            </ol>
            <p className="text-sm">{count} из {TRAINED} тренировок за 4 недели</p>
            <p className="text-sm text-muted">
              {hero.muscle ? "Мышцы в тонусе — держите темп, иначе персонаж снова станет мягче." : `Ещё ${TRAINED - count} — и у персонажа проявятся мышцы.`}
            </p>
          </>
        ) : (
          <>
            <ol className="flex gap-1.5" aria-label={`Уровень формы ${hero.fat} из 5`}>
              {[1, 2, 3, 4, 5].map((n) => <li key={n} className={`h-1.5 flex-1 rounded-full ${n <= hero.fat ? "bg-accent neon-glow" : "bg-line"}`} />)}
            </ol>
            <p className="text-sm">Форма {hero.fat} из 5{hero.muscle ? " · мышцы в тонусе" : ""}</p>
            <p className="text-sm text-muted">{hero.next ? `До следующего уровня: ${hero.next}.` : "Максимальный уровень — держите форму."}</p>
          </>
        )}
        <p className="text-xs text-muted">{hero.basis === "fat" ? "По доле жира из замеров" : "По весу и росту — добавьте замеры, будет точнее"}. Это иллюстрация, а не медицинская оценка.</p>
      </div>
    </section>
  );
}
