"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, label, also }: { href: string; label: string; also?: string }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" || path.startsWith("/add") : path.startsWith(href) || (also != null && path.startsWith(also));
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`flex-1 py-4 text-center text-[13px] font-semibold ${active ? "text-accent" : "text-muted"}`}>
      {label}
    </Link>
  );
}
