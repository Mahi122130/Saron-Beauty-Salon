import { getStorage, isFileName } from "@/server/media/storage";

/** Uploaded photos. A name is never used twice, so browsers may keep a photo for good. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const file = isFileName(name) ? await getStorage().read(name) : null;
  if (!file) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
