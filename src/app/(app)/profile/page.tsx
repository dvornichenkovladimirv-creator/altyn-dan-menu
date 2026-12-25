import { getProfile, toBody } from "@/lib/profile";
import { signOut } from "@/app/login/actions";
import { ProfileForm } from "./form";
import { ThemeSwitch } from "./theme";

export default async function ProfilePage() {
  const { email, profile } = await getProfile();
  const isNew = !toBody(profile);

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

      <ProfileForm initial={initial} isNew={isNew} />

      {!isNew && <ThemeSwitch />}

      <form action={signOut}>
        <button className="w-full py-3 text-sm font-semibold text-muted">Выйти</button>
      </form>
    </div>
  );
}
