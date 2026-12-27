import type { Metadata } from "next";
import type { ReactNode } from "react";

/** Accounts and private links have no place in search results, on the live site either. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PlainLayout({ children }: { children: ReactNode }) {
  return <div className="page py-12 sm:py-20">{children}</div>;
}
