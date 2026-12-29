"use client";

import { useRef } from "react";
import { Link, usePathname } from "@/i18n/navigation";

/** The list of admin pages: beside the page on large screens, behind a button on small ones. */
export function AdminNav({ label, items }: { label: string; items: { href: string; text: string }[] }) {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const isCurrent = (href: string) => (href === "/admin" ? path === href : path === href || path.startsWith(`${href}/`));
  const links = (
    <ul className="grid gap-1 max-lg:mt-2 max-lg:grid-cols-2 max-lg:rounded-3xl max-lg:bg-blush max-lg:p-3">
      {items.map(({ href, text }) => (
        <li key={href}>
          <Link
            href={href}
            prefetch={false}
            aria-current={isCurrent(href) ? "page" : undefined}
            className="flex min-h-11 items-center rounded-2xl px-4 py-2 hover:bg-rose aria-[current]:bg-plum aria-[current]:font-semibold aria-[current]:text-white"
          >
            {text}
          </Link>
        </li>
      ))}
    </ul>
  );
  const current = items.find((i) => isCurrent(i.href));
  return (
    <nav aria-label={label}>
      <details ref={menu} className="lg:hidden" onClick={(e) => (e.target as Element).closest("a") && menu.current?.removeAttribute("open")}>
        <summary className="btn btn-line w-full cursor-pointer">
          {label}
          {current && `: ${current.text}`}
        </summary>
        {links}
      </details>
      <div className="hidden lg:block">{links}</div>
    </nav>
  );
}
