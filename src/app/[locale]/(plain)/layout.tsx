import type { ReactNode } from "react";

export default function PlainLayout({ children }: { children: ReactNode }) {
  return <div className="page py-12 sm:py-20">{children}</div>;
}
