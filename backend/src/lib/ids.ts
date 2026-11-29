const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isBillId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** Upload keys look like `uploads/<billId>.<ext>`. */
export function billIdFromKey(key: string): string {
  const match = /^uploads\/([0-9a-f-]{36})\.(jpg|png|webp)$/.exec(key);
  if (!match || !isBillId(match[1])) throw new Error(`Unexpected upload key: ${key}`);
  return match[1];
}

export const UPLOAD_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Bedrock's per-image limit is 3.75 MB; the browser resizes photos well below this. */
export const MAX_IMAGE_BYTES = 3_750_000;
