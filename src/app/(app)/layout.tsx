import { NavLink } from "./nav-link";
import { Offline } from "@/components/offline";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <main className="flex-1 px-4 pb-28 pt-6"><Offline />{children}</main>
      <nav className="neon-top fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-md">
          <NavLink href="/" label="Сегодня" icon="today" />
          <NavLink href="/recipes" label="Питание" icon="food" also={["/plan"]} />
          <NavLink href="/body" label="Тело" icon="body" also={["/labs", "/vitamins"]} />
          <NavLink href="/workouts" label="Спорт" icon="sport" />
          <NavLink href="/profile" label="Профиль" icon="profile" />
        </div>
      </nav>
    </div>
  );
}
