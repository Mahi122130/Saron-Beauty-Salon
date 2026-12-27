"use client";

import { Link, usePathname } from "@/i18n/navigation";

/** A menu link that marks the page the visitor is on. */
export function NavLink({ href, className = "", children }: { href: string; className?: string; children: React.ReactNode }) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`underline-offset-8 hover:underline aria-[current]:underline ${className}`}
    >
      {children}
    </Link>
  );
}
