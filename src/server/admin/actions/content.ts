"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { addisTime, isCalendarDate } from "@/lib/slots";
import { time } from "../../booking/params";
import { key, optionalEmail, phone, withinLimit, type FormState } from "../../forms";
import { storePhoto } from "../../media/photos";
import { requireAdmin } from "../access";
import { addTimeOff, removeTimeOff, saveBusinessHours } from "../availability";
import { asHours, birr, failed, id, optionalText, read, readTexts, readWeek, ticked, whole, type Mistakes } from "../fields";
import { addGalleryPhoto, removeGalleryPhoto, saveGalleryItem, showStockPhotos } from "../gallery";
import { saveService } from "../services";
import { saveSettings } from "../settings";
import { createStylistAccount, removeStylistAccount, saveStylist } from "../stylists";
import { affectedState, goTo, guarded } from "./shared";

const confirmed = z.object({ confirmed: z.string().max(40).optional() });
const itemId = (raw: string | null) => (raw === null ? null : id.parse(raw));

/** The photo that came with a form, if any. Called last, so that nothing is stored for a form with mistakes. */
async function readPhoto(form: FormData, mistakes: Mistakes) {
  const file = form.get("photo");
  if (failed(mistakes) || !(file instanceof File) || file.size === 0) return null;
  const photo = await storePhoto(file);
  if (!photo) mistakes.photo = key("photoInvalid");
  return photo;
}

const serviceSchema = z.object({ price: birr(0), durationMin: whole(5, 720), sortOrder: whole(0, 999), isActive: ticked, removePhoto: ticked });

export async function saveServiceAction(rawId: string | null, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const serviceId = itemId(rawId);
  const mistakes: Mistakes = {};
  const data = read(serviceSchema, form, mistakes);
  const texts = readTexts(form, { name: 80, description: 500 }, mistakes);
  let created = "";
  const state = await guarded("service.save", async () => {
    const photo = await readPhoto(form, mistakes);
    if (!data || failed(mistakes)) return failed(mistakes)!;
    const { price, ...values } = data;
    const result = await saveService(admin, serviceId, { ...values, priceSantim: price, texts, photo });
    if (result.ok && !serviceId) created = result.value.id;
    refresh();
    return result.ok ? { status: "stored" } : { error: "notPossible" };
  });
  return created ? goTo(`/admin/services/${created}`, "added") : state;
}

const stylistSchema = z.object({ sortOrder: whole(0, 999), isActive: ticked, removePhoto: ticked }).extend(confirmed.shape);

export async function saveStylistAction(rawId: string | null, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const stylistId = itemId(rawId);
  const mistakes: Mistakes = {};
  const data = read(stylistSchema, form, mistakes);
  const texts = readTexts(form, { name: 60, bio: 600 }, mistakes);
  const shifts = readWeek(form, mistakes);
  const serviceIds = z.array(id).max(200).parse(form.getAll("services"));
  let created = "";
  const state = await guarded("stylist.save", async () => {
    const photo = await readPhoto(form, mistakes);
    if (!data || failed(mistakes)) return failed(mistakes)!;
    const { confirmed, ...values } = data;
    const result = await saveStylist(admin, stylistId, { ...values, serviceIds, shifts, texts, photo }, confirmed);
    if (!result.ok) return result.reason === "affected" ? affectedState(result.visits) : { error: "notPossible" };
    if (!stylistId) created = result.value.id;
    refresh();
    return { status: "stored" };
  });
  return created ? goTo(`/admin/stylists/${created}`, "added") : state;
}

const accountSchema = z.object({ accountEmail: z.email(key("emailInvalid")).max(200, key("tooLong")) });

export async function createAccountAction(rawId: string, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const stylistId = id.parse(rawId);
  const mistakes: Mistakes = {};
  const data = read(accountSchema, form, mistakes);
  if (!data) return failed(mistakes)!;
  if (!(await withinLimit("stylist-account", admin.id, 60 * 60, 20))) return { error: "tooManyAttempts" };
  let done = false;
  const state = await guarded("stylist.account", async () => {
    const result = await createStylistAccount(admin, stylistId, data.accountEmail);
    done = result === "created";
    return result === "emailUnusable" ? { fieldErrors: { accountEmail: "emailUnusable" } } : { error: "notPossible" };
  });
  return done ? goTo(`/admin/stylists/${stylistId}`, "accountCreated") : state;
}

export async function removeAccountAction(rawId: string) {
  const admin = await requireAdmin();
  const stylistId = id.parse(rawId);
  return goTo(`/admin/stylists/${stylistId}`, (await removeStylistAccount(admin, stylistId)) ? "accountRemoved" : "notPossible");
}

export async function saveHoursAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const mistakes: Mistakes = {};
  const hours = asHours(readWeek(form, mistakes));
  const data = read(confirmed, form, mistakes);
  if (!data || failed(mistakes)) return failed(mistakes)!;
  return guarded("hours.save", async () => {
    const result = await saveBusinessHours(admin, hours, data.confirmed);
    if (!result.ok) return result.reason === "affected" ? affectedState(result.visits) : { error: "notPossible" };
    refresh();
    return { status: "stored" };
  });
}

const day = z.string(key("dateInvalid")).refine(isCalendarDate, key("dateInvalid"));
const timeOffSchema = z
  .object({ who: z.union([z.literal("salon"), id]), fromDate: day, toDate: day, allDay: ticked, fromTime: z.string().optional(), toTime: z.string().optional(), reason: optionalText(200) })
  .extend(confirmed.shape)
  .transform((v, ctx) => {
    const at = (field: "fromTime" | "toTime") => {
      const result = time.safeParse(v[field]);
      if (!result.success) ctx.addIssue({ code: "custom", path: [field], message: key("dateInvalid") });
      return result.data ?? 0;
    };
    const startsAt = addisTime(v.fromDate, v.allDay ? 0 : at("fromTime"));
    const endsAt = addisTime(v.toDate, v.allDay ? 24 * 60 : at("toTime"));
    return { stylistId: v.who === "salon" ? null : v.who, startsAt, endsAt, reason: v.reason, confirmed: v.confirmed };
  });

export async function addTimeOffAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const mistakes: Mistakes = {};
  const data = read(timeOffSchema, form, mistakes);
  if (!data) return failed(mistakes)!;
  if (data.endsAt <= data.startsAt) return { fieldErrors: { toDate: "timeOrder" } };
  return guarded("timeOff.add", async () => {
    const { confirmed, ...period } = data;
    const result = await addTimeOff(admin, period, confirmed);
    if (!result.ok) return result.reason === "affected" ? affectedState(result.visits) : { error: "notPossible" };
    refresh();
    return { status: "stored" };
  });
}

export async function removeTimeOffAction(rawId: string) {
  const admin = await requireAdmin();
  return goTo("/admin/time-off", (await removeTimeOff(admin, id.parse(rawId))) ? "removed" : "notPossible");
}

const gallerySchema = z.object({ sortOrder: whole(0, 999), isVisible: ticked });

export async function addPhotoAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const mistakes: Mistakes = {};
  const data = read(gallerySchema, form, mistakes);
  const texts = readTexts(form, { alt: 200 }, mistakes);
  if (form.get("consent") !== "on") mistakes.consent = key("consentMissing");
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) mistakes.photo = key("required");
  return guarded("gallery.add", async () => {
    const photo = await readPhoto(form, mistakes);
    if (!data || !photo || failed(mistakes)) return failed(mistakes) ?? { error: "unexpected" };
    const result = await addGalleryPhoto(admin, photo, { ...data, texts });
    refresh();
    return result.ok ? { status: "stored" } : { error: "notPossible" };
  });
}

export async function savePhotoAction(rawId: string, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const itemId = id.parse(rawId);
  const mistakes: Mistakes = {};
  const data = read(gallerySchema, form, mistakes);
  const texts = readTexts(form, { alt: 200 }, mistakes);
  if (!data || failed(mistakes)) return failed(mistakes)!;
  return guarded("gallery.save", async () => {
    const result = await saveGalleryItem(admin, itemId, { ...data, texts });
    refresh();
    return result.ok ? { status: "stored" } : { error: "notPossible" };
  });
}

export async function removePhotoAction(rawId: string) {
  const admin = await requireAdmin();
  return goTo("/admin/gallery", (await removeGalleryPhoto(admin, id.parse(rawId))) ? "removed" : "notPossible");
}

export async function stockPhotosAction(show: boolean) {
  const admin = await requireAdmin();
  await showStockPhotos(admin, z.boolean().parse(show));
  return goTo("/admin/gallery", "saved");
}

const degrees = (limit: number) =>
  z.string().trim().transform((text, ctx) => {
    if (text === "") return null;
    const value = /^-?\d{1,3}(\.\d+)?$/.test(text) ? Number(text) : NaN;
    if (Math.abs(value) <= limit) return Math.round(value * 1e6) / 1e6;
    ctx.addIssue({ code: "custom", message: key("numberInvalid") });
    return z.NEVER;
  });
const settingsSchema = z.object({
  phone,
  whatsapp: phone,
  email: z.string().trim().default("").pipe(optionalEmail).transform((v) => v ?? null),
  latitude: degrees(90),
  longitude: degrees(180),
  slotStepMin: whole(5, 120),
  minNoticeHours: whole(0, 168),
  maxAdvanceDays: whole(1, 365),
  changeCutoffHours: whole(0, 168),
  depositsEnabled: ticked,
  depositPercent: whole(1, 100),
  refundBeforeCutoff: ticked,
  refundAfterCutoff: ticked,
  refundNoShow: ticked,
  keepClientsMonths: z.string().trim().default("").transform((v) => v || null).pipe(whole(1, 120).nullable()),
});

export async function saveSettingsAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const mistakes: Mistakes = {};
  const data = read(settingsSchema, form, mistakes);
  const texts = readTexts(form, { address: 200, aboutText: 1500 }, mistakes);
  if (data && (data.latitude === null) !== (data.longitude === null)) mistakes[data.latitude === null ? "latitude" : "longitude"] = key("required");
  if (!data || failed(mistakes)) return failed(mistakes)!;
  return guarded("settings.save", async () => {
    const { minNoticeHours, changeCutoffHours, ...values } = data;
    await saveSettings(admin, { ...values, minNoticeMin: minNoticeHours * 60, changeCutoffMin: changeCutoffHours * 60 }, texts);
    refresh();
    return { status: "stored" };
  });
}
