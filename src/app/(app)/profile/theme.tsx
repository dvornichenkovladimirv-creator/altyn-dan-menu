import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

const OPTIONS = [["dark", "Тёмная"], ["light", "Светлая"], ["system", "Как в телефоне"]] as const;

async function setTheme(formData: FormData) {
  "use server";
  const value = String(formData.get("theme"));
  if (!OPTIONS.some(([k]) => k === value)) return;
  (await cookies()).set("theme", value, { maxAge: 60 * 60 * 24 * 365, path: "/", sameSite: "lax" });
  revalidatePath("/", "layout");
}

export async function ThemeSwitch() {
  const saved = (await cookies()).get("theme")?.value;
  const current = saved === "light" || saved === "system" ? saved : "dark";
  return (
    <section className="card">
      <h2 className="font-semibold">Оформление</h2>
      <form action={setTheme} className="mt-2 grid grid-cols-3 gap-2">
        {OPTIONS.map(([value, label]) => (
          <button key={value} name="theme" value={value} aria-pressed={current === value}
            className={`rounded-xl border py-2.5 text-sm font-medium ${current === value ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface"}`}>
            {label}
          </button>
        ))}
      </form>
    </section>
  );
}
