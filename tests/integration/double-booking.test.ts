/**
 * Proves that PostgreSQL itself refuses double bookings. These tests write to the table directly over
 * separate connections, with no application checks or locks in the way.
 */
import { randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";

const CONNECTIONS = 20;
const OVERLAP = "23P01"; // exclusion_violation
// With many simultaneous inserts PostgreSQL may end a tie by cancelling one as a deadlock. It is refused too.
const DEADLOCK = "40P01";

// PostgreSQL waits one second before it looks for a deadlock. Looking sooner makes the tests fast and does
// not change which bookings are accepted.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: CONNECTIONS,
  options: "-c deadlock_timeout=20ms",
});
let clientId: string;
let serviceId: string;
let stylists: string[];

const at = (minutes: number) => new Date(Date.UTC(2030, 0, 7, 6, minutes)); // Monday, 9:00 in Addis Ababa

type Slot = { stylistId?: string; start?: number; duration?: number; status?: string };

async function insert(db: Pool | PoolClient, { stylistId = stylists[0]!, start = 0, duration = 60, status = "CONFIRMED" }: Slot = {}) {
  const id = randomUUID();
  await db.query(
    `INSERT INTO "Booking" ("id","reference","clientId","serviceId","stylistId","startsAt","endsAt","status","holdExpiresAt",
       "contactName","contactPhone","serviceNames","priceSantim","durationMin","locale","updatedAt")
     VALUES ($1,$1,$2,$3,$4,$5,$6,$7::"BookingStatus",$8,'Test','+251911000000','{}',50000,$9,'en',now())`,
    [id, clientId, serviceId, stylistId, at(start), at(start + duration), status, status === "HELD" ? at(10) : null, duration],
  );
  return id;
}

/** Opens every connection first, then sends all the statements at the same moment. */
async function atOnce(slots: Slot[]) {
  const clients = await Promise.all(slots.map(() => pool.connect()));
  try {
    const results = await Promise.allSettled(clients.map((c, i) => insert(c, slots[i])));
    return {
      booked: results.filter((r) => r.status === "fulfilled").length,
      refusals: results.flatMap((r) => (r.status === "rejected" ? [r.reason.code as string] : [])),
    };
  } finally {
    clients.forEach((c) => c.release());
  }
}

const same = (slot: Slot = {}) => Array.from({ length: CONNECTIONS }, () => slot);
// Other test files keep their own bookings in the same database.
const clear = () => pool.query(`DELETE FROM "Booking" WHERE "clientId" = $1`, [clientId]);
const count = async () => (await pool.query(`SELECT count(*)::int AS n FROM "Booking" WHERE "clientId" = $1`, [clientId])).rows[0].n as number;

/** Looks for the fault itself: two active bookings of one stylist that share any time. */
const overlaps = async () =>
  (
    await pool.query(`SELECT count(*)::int AS n FROM "Booking" a JOIN "Booking" b
      ON a."stylistId" = b."stylistId" AND a."id" < b."id" AND a."startsAt" < b."endsAt" AND b."startsAt" < a."endsAt"
      WHERE a."status" IN ('HELD','CONFIRMED','COMPLETED') AND b."status" IN ('HELD','CONFIRMED','COMPLETED')`)
  ).rows[0].n as number;

beforeAll(async () => {
  [clientId, serviceId] = [randomUUID(), randomUUID()];
  stylists = Array.from({ length: CONNECTIONS }, () => randomUUID());
  await pool.query(`INSERT INTO "Client" ("id","name","updatedAt") VALUES ($1,'Test',now())`, [clientId]);
  await pool.query(`INSERT INTO "Service" ("id","slug","priceSantim","durationMin") VALUES ($1,$1,50000,60)`, [serviceId]);
  await pool.query(`INSERT INTO "Stylist" ("id","slug") SELECT x, x FROM unnest($1::text[]) x`, [stylists]);
});
beforeEach(() => clear());
afterAll(async () => {
  await clear();
  await pool.query(`DELETE FROM "Stylist" WHERE "id" = ANY($1)`, [stylists]);
  await pool.query(`DELETE FROM "Service" WHERE "id" = $1`, [serviceId]);
  await pool.query(`DELETE FROM "Client" WHERE "id" = $1`, [clientId]);
  await pool.end();
});

test.each([
  ["the same time", 0],
  ["times that only partly overlap", 5],
])("20 simultaneous bookings of %s: exactly one succeeds, 10 rounds in a row", async (_, step) => {
  for (let round = 0; round < 10; round++) {
    await clear();
    const { booked, refusals } = await atOnce(same().map((_, i) => ({ start: i * step, duration: 180 })));
    expect(booked).toBe(1);
    expect(refusals).toHaveLength(CONNECTIONS - 1);
    expect(refusals.filter((code) => code !== OVERLAP && code !== DEADLOCK)).toEqual([]);
    expect(await count()).toBe(1);
    expect(await overlaps()).toBe(0);
  }
});

test("with the stylist locked first, as the booking code will do, every refusal is a clean overlap", async () => {
  const clients = await Promise.all(same().map(() => pool.connect()));
  const results = await Promise.all(
    clients.map(async (c) => {
      try {
        await c.query("BEGIN");
        await c.query(`SELECT 1 FROM "Stylist" WHERE "id" = $1 FOR UPDATE`, [stylists[0]]);
        await insert(c);
        await c.query("COMMIT");
        return "booked";
      } catch (error) {
        await c.query("ROLLBACK");
        return (error as { code: string }).code;
      } finally {
        c.release();
      }
    }),
  );
  expect(results.filter((r) => r === "booked")).toHaveLength(1);
  expect(results.filter((r) => r === OVERLAP)).toHaveLength(CONNECTIONS - 1);
});

test.each([
  ["COMMIT", "refused"],
  ["ROLLBACK", "booked"],
])("a second booking waits for an unfinished first one; after %s it is %s", async (end, expected) => {
  const [first, second] = [await pool.connect(), await pool.connect()];
  try {
    await first.query("BEGIN");
    await insert(first);
    let settled = false;
    const attempt = insert(second)
      .then(() => "booked", (e) => (e.code === OVERLAP ? "refused" : e.code))
      .finally(() => (settled = true));
    await new Promise((r) => setTimeout(r, 300));
    expect(settled).toBe(false);
    await first.query(end);
    expect(await attempt).toBe(expected);
    expect(await count()).toBe(1);
  } finally {
    first.release();
    second.release();
  }
});

test("does not refuse valid bookings: back to back, or with different stylists", async () => {
  expect((await atOnce(same().map((_, i) => ({ start: i * 45, duration: 45 })))).booked).toBe(CONNECTIONS);
  await clear();
  expect((await atOnce(stylists.map((stylistId) => ({ stylistId })))).booked).toBe(CONNECTIONS);
});

test.each(["HELD", "CONFIRMED", "COMPLETED"])("%s keeps the time taken", async (status) => {
  await insert(pool, { status });
  await expect(insert(pool, { start: 30 })).rejects.toMatchObject({ code: OVERLAP });
});

test.each(["CANCELLED", "EXPIRED", "NO_SHOW"])("%s frees the time, and cannot be revived once it is retaken", async (status) => {
  const old = await insert(pool, { status });
  await insert(pool);
  await expect(pool.query(`UPDATE "Booking" SET "status"='CONFIRMED' WHERE "id"=$1`, [old])).rejects.toMatchObject({ code: OVERLAP });
});

test("two bookings moved to the same free time at once: one moves, the other keeps its old time", async () => {
  const ids = [await insert(pool, { start: 0 }), await insert(pool, { start: 60 })];
  const move = (id: string) =>
    pool.query(`UPDATE "Booking" SET "startsAt"=$2, "endsAt"=$3 WHERE "id"=$1`, [id, at(300), at(360)]);
  const results = await Promise.allSettled(ids.map(move));
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const { rows } = await pool.query(`SELECT "startsAt" FROM "Booking" WHERE "clientId" = $1 ORDER BY "startsAt"`, [clientId]);
  expect(rows).toHaveLength(2);
  expect(rows[0].startsAt < at(120)).toBe(true);
  expect(rows[1].startsAt).toEqual(at(300));
});

test("control: without the database rule the same inserts do double book", async () => {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query(`ALTER TABLE "Booking" DROP CONSTRAINT booking_no_overlap`);
    await insert(c);
    await insert(c);
    expect((await c.query(`SELECT count(*)::int AS n FROM "Booking" WHERE "clientId" = $1`, [clientId])).rows[0].n).toBe(2);
  } finally {
    await c.query("ROLLBACK"); // puts the rule back
    c.release();
  }
  await insert(pool);
  await expect(insert(pool)).rejects.toMatchObject({ code: OVERLAP });
});
