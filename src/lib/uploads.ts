import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { MAX_IMAGE_BYTES } from "./types";

/** Images attached to help replies live on local disk; MongoDB only keeps the file name. */
const DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");

const EXT_BY_TYPE: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };
const TYPE_BY_EXT: Record<string, string> = Object.fromEntries(Object.entries(EXT_BY_TYPE).map(([type, ext]) => [ext, type]));
const NAME = /^[0-9a-f-]{36}\.(png|jpg|gif|webp)$/;

/** Saves an uploaded image and returns its stored file name, or undefined when no file was sent. */
export async function saveImage(file: FormDataEntryValue | null): Promise<string | undefined> {
  if (!(file instanceof File) || file.size === 0) return undefined;
  const ext = EXT_BY_TYPE[file.type];
  if (!ext) throw new Error("Only PNG, JPEG, GIF or WebP images can be attached");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Image is too large");

  const name = `${randomUUID()}.${ext}`;
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, name), Buffer.from(await file.arrayBuffer()));
  return name;
}

/** Reads a stored image back. Null for a name `saveImage` could not have produced, or a missing file. */
export async function readImage(name: string): Promise<{ bytes: Buffer; type: string } | null> {
  if (!NAME.test(name)) return null;
  try {
    return { bytes: await readFile(path.join(DIR, name)), type: TYPE_BY_EXT[name.slice(name.lastIndexOf(".") + 1)] };
  } catch {
    return null;
  }
}
