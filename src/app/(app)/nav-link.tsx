"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, React.ReactNode> = {
  today: <><path d="M4 11.5 12 5l8 6.5" /><path d="M6.5 10v8.5h11V10" /><path d="M10 18.5v-5h4v5" /></>,
  food: <><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="3.2" /></>,
  body: <><rect x="4.5" y="5" width="15" height="14" rx="3.5" /><path d="M9 9.5a3.5 3.5 0 0 1 6 0" /><path d="m12 9.5 1.2-1.6" /></>,
  sport: <><path d="M7 8v8M4.5 10v4M17 8v8M19.5 10v4M7 12h10" /></>,
  profile: <><circle cx="12" cy="9" r="3.5" /><path d="M5.5 19a6.5 6.5 0 0 1 13 0" /></>,
};

export function NavLink({ href, label, icon, also }: { href: string; label: string; icon: keyof typeof ICONS; also?: string[] }) {
  const path = usePathname();
  const active = href === "/"
    ? path === "/" || path.startsWith("/add") || path.startsWith("/habits")
    : path.startsWith(href) || (also ?? []).some((a) => path.startsWith(a));
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`flex flex-1 flex-col items-center gap-0.5 pb-2.5 pt-2 text-[11px] font-semibold ${active ? "text-accent" : "text-muted"}`}>
      <span className={`grid h-7 w-12 place-items-center rounded-full ${active ? "bg-accent-soft neon-glow" : ""}`}>
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[icon]}</svg>
      </span>
      {label}
    </Link>
  );
}
