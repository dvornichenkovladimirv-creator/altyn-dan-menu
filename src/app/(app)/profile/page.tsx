import Link from "next/link";
import { getProfile, toBody } from "@/lib/profile";
import { signOut } from "@/app/login/actions";
import { ProfileForm } from "./form";
import { ThemeSwitch } from "./theme";
import { Reminders, type ReminderSettings } from "./reminders";
import { Watch } from "./watch";
import { EnergyCard } from "./energy";
import { loadEnergy } from "@/lib/energy-data";
import { almaty } from "@/lib/sleep";
import { formatDay } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

const DEFAULTS: ReminderSettings = { water_enabled: true, water_from: 9, water_to: 21, water_step: 2, weight_enabled: true, weight_hour: 8, sleep_enabled: true, sleep_hour: 22, workout_enabled: true, workout_hour: 18, weekly_enabled: true, weekly_hour: 19 };

// Открытый ключ подписи уведомлений выдаёт функция рассылки; он не секретный и меняется крайне редко.
async function pushKey(): Promise<string | null> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/reminders`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) });
    return res.ok ? ((await res.json()) as { publicKey?: string }).publicKey ?? null : null;
  } catch {
    return null;
  }
}

export default async function ProfilePage() {
  const { email, profile } = await getProfile();
  const isNew = !toBody(profile);
  const supabase = await createClient();
  const [publicKey, { data: saved }, { data: importKey }, energy] = await Promise.all([
    isNew ? null : pushKey(),
    supabase.from("reminders").select("water_enabled,water_from,water_to,water_step,weight_enabled,weight_hour,sleep_enabled,sleep_hour,workout_enabled,workout_hour,weekly_enabled,weekly_hour").maybeSingle(),
    supabase.from("import_keys").select("key,last_used_at,last_result").maybeSingle(),
    loadEnergy(profile),
  ]);
  const used = importKey?.last_used_at ? almaty(new Date(importKey.last_used_at as string)) : null;

  const initial: Record<string, string> = {};
  if (profile) {
    for (const [k, val] of Object.entries(profile)) {
      if (val != null && typeof val !== "boolean") initial[k] = String(val);
    }
    if (profile.halal) initial.halal = "on";
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{isNew ? "Расскажите о себе" : "Профиль"}</h1>
        <p className="mt-1 text-sm text-muted">
          {isNew ? "По этим данным рассчитаем норму калорий и БЖУ." : email}
        </p>
      </header>

      {/* key: после «Поставить норму» форма должна показать новое число, а не затереть его старым. */}
      <ProfileForm key={profile?.kcal_override ?? "auto"} initial={initial} isNew={isNew} />

      {energy && <EnergyCard view={energy} />}

      {!isNew && <Reminders publicKey={publicKey} settings={(saved as ReminderSettings | null) ?? DEFAULTS} />}

      {!isNew && (
        <Watch
          url={importKey ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/health-import?key=${importKey.key}` : null}
          lastUsed={used ? `${formatDay(used.day)}, ${used.time}` : null}
          lastResult={(importKey?.last_result as string | null) ?? null}
        />
      )}

      {!isNew && (
        <Link href="/report" className="card flex items-center justify-between gap-3">
          <span><span className="block font-semibold">Отчёт и данные</span><span className="block text-sm text-muted">PDF для врача и все записи в Excel</span></span>
          <span aria-hidden className="text-xl text-muted">›</span>
        </Link>
      )}

      {!isNew && <ThemeSwitch />}

      <form action={signOut}>
        <button className="w-full py-3 text-sm font-semibold text-muted">Выйти</button>
      </form>
    </div>
  );
}
