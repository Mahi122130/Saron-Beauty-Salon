import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import type { Db } from "../booking/slots";
import { logError } from "../log";
import { getStorage } from "./storage";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_SIDE = 2000;
const FORMATS = ["jpeg", "png", "webp", "avif", "heif"];

export type StoredPhoto = { path: string; width: number; height: number };

/**
 * Makes a new picture out of what was sent, and stores only that: any hidden data, such as where a phone took
 * the photo, is gone. Returns null when the file is not a photo.
 */
export async function storePhoto(file: File): Promise<StoredPhoto | null> {
  if (file.size === 0 || file.size > MAX_BYTES) return null;
  let made;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 });
    if (!FORMATS.includes((await image.metadata()).format)) return null;
    made = await image
      .rotate() // as the phone was held
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    return null;
  }
  const path = `${randomUUID()}.webp`;
  await getStorage().save(path, made.data);
  return { path, width: made.info.width, height: made.info.height };
}

/** After the database has let go of a photo. A file that stays behind does no harm, so this never fails. */
export async function removeFile(path: string | null | undefined) {
  if (path) await getStorage().remove(path).catch((error) => logError("media.remove", error));
}

/** Runs a change that uses a new photo. If the change is refused or fails, the file goes too. */
export async function withPhoto<R extends { ok: boolean }>(photo: StoredPhoto | null, change: () => Promise<R>) {
  let kept = false;
  try {
    const result = await change();
    kept = result.ok;
    return result;
  } finally {
    if (!kept) await removeFile(photo?.path);
  }
}

/** Sets, replaces or takes away the photo of one service or stylist. Returns the new ID and the file to remove afterwards. */
export async function swapPhoto(tx: Db, currentId: string | null, photo: StoredPhoto | null, remove: boolean) {
  if (!photo && !remove) return { id: currentId, oldPath: null };
  const id = photo ? (await tx.mediaAsset.create({ data: photo })).id : null;
  const old = currentId ? await tx.mediaAsset.delete({ where: { id: currentId } }) : null; // the link to it becomes empty
  return { id, oldPath: old?.path ?? null };
}
