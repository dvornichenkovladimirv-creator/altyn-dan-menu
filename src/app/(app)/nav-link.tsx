"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, label }: { href: string; label: string }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" || path.startsWith("/add") : path.startsWith(href);
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`flex-1 py-4 text-center text-[13px] font-semibold ${active ? "text-accent" : "text-muted"}`}>
      {label}
    </Link>
  );
}
