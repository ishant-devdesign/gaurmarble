import sharp from "sharp";

export const GUIDE_MEDIA_INPUT_LIMIT = 3 * 1024 * 1024;
export const GUIDE_MEDIA_OUTPUT_LIMIT = 2 * 1024 * 1024;
export const GUIDE_MEDIA_MAX_PIXELS = 24_000_000;
export const GUIDE_MEDIA_MAX_DIMENSION = 1600;
const formats = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" } as const;
type Mime = keyof typeof formats;

export class GuideMediaError extends Error {
  readonly status: 400 | 403 | 413 | 415 | 422;
  constructor(status: 400 | 403 | 413 | 415 | 422, message: string) { super(message); this.status=status; }
}

export function assertGuideMediaRequest(request: Request): Mime {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (origin !== new URL(request.url).origin || (fetchSite && fetchSite !== "same-origin") || request.headers.get("x-gaur-media-consent") !== "public-image")
    throw new GuideMediaError(403, "Upload requires same-site confirmation that this image will be public.");
  const mime = request.headers.get("content-type")?.toLowerCase();
  if (!mime || !Object.hasOwn(formats, mime))
    throw new GuideMediaError(415, "Select a JPEG, PNG or WebP image.");
  const size = request.headers.get("content-length");
  if (size !== null && (!/^\d+$/.test(size) || Number(size) > GUIDE_MEDIA_INPUT_LIMIT))
    throw new GuideMediaError(413, "Image must be 3 MB or smaller.");
  return mime as Mime;
}

// Bound streaming reads even if a client omits or falsifies Content-Length.
export async function readGuideMediaBody(request: Request): Promise<Buffer> {
  if (!request.body) throw new GuideMediaError(400, "No image received.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > GUIDE_MEDIA_INPUT_LIMIT) {
        void reader.cancel().catch(() => {});
        throw new GuideMediaError(413, "Image must be 3 MB or smaller.");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  if (!bytes) throw new GuideMediaError(400, "No image received.");
  return Buffer.concat(chunks, bytes);
}

export async function normalizeGuideImage(input: Buffer, mime: Mime): Promise<Buffer> {
  if (input.length > GUIDE_MEDIA_INPUT_LIMIT) throw new GuideMediaError(413, "Image must be 3 MB or smaller.");
  try {
    const image = sharp(input, { failOn: "warning", limitInputPixels: GUIDE_MEDIA_MAX_PIXELS });
    const data = await image.metadata();
    if (data.format !== formats[mime]) throw new GuideMediaError(415, "Image contents do not match the selected file type.");
    if (!data.width || !data.height || data.width * data.height > GUIDE_MEDIA_MAX_PIXELS || (data.pages ?? 1) !== 1 || data.width > 12000 || data.height > 12000)
      throw new GuideMediaError(422, "Choose a single still image of up to 24 megapixels.");
    // Auto-orient based on EXIF before stripping all source metadata. No SVG/GIF or arbitrary file serving.
    for (const quality of [82, 68, 54]) {
      const result = await image.clone().autoOrient().resize({
        width: GUIDE_MEDIA_MAX_DIMENSION, height: GUIDE_MEDIA_MAX_DIMENSION, fit: "inside", withoutEnlargement: true,
      }).webp({ quality }).timeout({ seconds: 10 }).toBuffer();
      if (result.length <= GUIDE_MEDIA_OUTPUT_LIMIT) return result;
    }
    throw new GuideMediaError(422, "Could not make this image small enough. Try a smaller image.");
  } catch (error) {
    if (error instanceof GuideMediaError) throw error;
    throw new GuideMediaError(422, "Could not read or resize this image. Choose a valid still photo of up to 24 megapixels.");
  }
}
