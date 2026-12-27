import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { getAuth } from "@/server/auth/auth";
import { getUserFromHeaders } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { setEmailAdapter, type Email } from "@/server/email/adapter";

const db = getDb();
const PASSWORD = "correct horse battery";
let inbox: Email[] = [];
let n = 0;

beforeAll(() => setEmailAdapter({ send: async (email) => void inbox.push(email) }));
afterAll(() => setEmailAdapter(undefined));
beforeEach(() => {
  inbox = [];
});

const newEmail = () => `auth-${++n}@example.com`;
const nextEmail = async () => {
  await vi.waitFor(() => expect(inbox).toHaveLength(1));
  return inbox.pop()!;
};
const signUp = (email: string, extra: Record<string, unknown> = {}) =>
  getAuth().api.signUpEmail({ body: { name: "Test", email, password: PASSWORD, locale: "om", ...extra } as never });
const signIn = async (email: string, password = PASSWORD) => {
  const res = await getAuth().api.signInEmail({ body: { email, password }, asResponse: true });
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return { status: res.status, headers: new Headers({ cookie }) };
};
async function verifiedUser() {
  const email = newEmail();
  await signUp(email);
  await nextEmail();
  await db.user.update({ where: { email }, data: { emailVerified: true } });
  return email;
}

test("an account needs a confirmed email before sign-in, and the email is in the chosen language", async () => {
  const email = newEmail();
  await signUp(email);
  const message = await nextEmail();
  expect(message.subject).toBe("Teessoo imeelii keessan mirkaneessaa");
  expect((await signIn(email)).status).toBe(403);

  const link = /http\S+/.exec(message.text)![0];
  await getAuth().handler(new Request(link));
  const session = await signIn(email);
  expect(session.status).toBe(200);
  expect(await getUserFromHeaders(session.headers)).toMatchObject({ email, role: "CLIENT" });
});

test("registering an address that has an account looks the same and changes nothing", async () => {
  const email = await verifiedUser();
  const before = await db.user.findUniqueOrThrow({ where: { email }, include: { accounts: true } });
  const again = await signUp(email, { name: "Someone else", password: "another password" });
  const fresh = await signUp(newEmail());
  expect(Object.keys(again.user).sort()).toEqual(Object.keys(fresh.user).sort());
  expect(again.token).toBe(fresh.token);
  expect(await db.user.findUniqueOrThrow({ where: { email }, include: { accounts: true } })).toEqual(before);
});

test("nobody can choose their own role", async () => {
  const email = newEmail();
  await signUp(email, { role: "ADMIN" });
  await nextEmail();
  expect((await db.user.findUniqueOrThrow({ where: { email } })).role).toBe("CLIENT");

  const session = await signIn(await verifiedUser());
  await getAuth().api.updateUser({ body: { role: "ADMIN" } as never, headers: session.headers }).catch(() => undefined);
  expect((await getUserFromHeaders(session.headers))?.role).toBe("CLIENT");
});

test("a reset token is never stored, works once, and signs out every device", async () => {
  const email = await verifiedUser();
  const session = await signIn(email);
  await getAuth().api.requestPasswordReset({ body: { email } });
  const token = new URL(/http\S+/.exec((await nextEmail()).text)![0]).searchParams.get("token")!;
  expect(token.length).toBeGreaterThan(20);

  const [verifications, messages] = [await db.verification.findMany(), await db.message.findMany()];
  expect(verifications.length).toBeGreaterThan(0);
  expect(JSON.stringify([verifications, messages])).not.toContain(token);

  const reset = () => getAuth().api.resetPassword({ body: { token, newPassword: "a brand new password" } });
  await reset();
  await expect(reset()).rejects.toThrow();
  expect(await getUserFromHeaders(session.headers)).toBeNull();
  expect((await signIn(email)).status).toBe(401);
  expect((await signIn(email, "a brand new password")).status).toBe(200);
});

test("asking to reset an unknown address gives the same answer and sends nothing", async () => {
  const known = await getAuth().api.requestPasswordReset({ body: { email: await verifiedUser() } });
  await nextEmail();
  const unknown = await getAuth().api.requestPasswordReset({ body: { email: newEmail() } });
  expect(unknown).toEqual(known);
  expect(inbox).toHaveLength(0);
});

test("deactivating an account ends its access at once and blocks sign-in", async () => {
  const email = await verifiedUser();
  const session = await signIn(email);
  await db.user.update({ where: { email }, data: { isActive: false } });
  expect(await getUserFromHeaders(session.headers)).toBeNull();
  expect((await signIn(email)).status).not.toBe(200);
});

test("the session token from the database is not enough to sign in", async () => {
  const email = await verifiedUser();
  const { headers } = await signIn(email);
  const { token } = await db.session.findFirstOrThrow({ where: { user: { email } } });
  const cookieName = headers.get("cookie")!.split("=")[0]!;
  expect(await getUserFromHeaders(new Headers({ cookie: `${cookieName}=${token}` }))).toBeNull();
});
