import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Db } from "../booking/slots";
import { getDb } from "../db";
import type { Admin } from "./access";

/** Old and new value of each changed field, or true where the value is personal and only the change is kept. */
export type Changes = Record<string, [from: unknown, to: unknown] | true>;

/** Written in the transaction of the change itself, so neither exists without the other. */
export const audit = (tx: Db, admin: Admin, action: string, entity: string, entityId: string | null, changes: Prisma.InputJsonObject | Changes = {}) =>
  tx.auditLog.create({
    data: { actorId: admin.id, action, entity, entityId, ...(Object.keys(changes).length > 0 && { changes: changes as Prisma.InputJsonObject }) },
  });

export function changesBetween<T extends object>(before: Partial<T>, after: T, personal: readonly (keyof T)[] = []): Changes {
  const plain = (v: unknown) => (v === undefined ? null : v);
  return Object.fromEntries(
    (Object.keys(after) as (keyof T & string)[])
      .filter((k) => JSON.stringify(plain(before[k])) !== JSON.stringify(plain(after[k])))
      .map((k) => [k, personal.includes(k) ? true : [plain(before[k]), plain(after[k])]]),
  );
}

export const AUDIT_PAGE = 40;

export async function getAuditLog(_: Admin, page: number) {
  const rows = await getDb().auditLog.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * AUDIT_PAGE,
    take: AUDIT_PAGE + 1,
    include: { actor: { select: { name: true } } },
  });
  return { rows: rows.slice(0, AUDIT_PAGE), hasMore: rows.length > AUDIT_PAGE };
}
