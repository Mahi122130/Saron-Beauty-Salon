import type { ReactNode } from "react";

export const Notice = ({ children, good = false }: { children: ReactNode; good?: boolean }) => (
  <p role={good ? "status" : "alert"} className={`mb-6 border-l-4 bg-blush p-4 ${good ? "border-success" : "border-danger"}`}>
    {children}
  </p>
);
