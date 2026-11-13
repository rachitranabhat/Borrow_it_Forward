import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { badRequest, notFound } from "../lib/errors.ts";
import { now, randomToken } from "../lib/util.ts";
import type { Ctx } from "./context.ts";

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export const uploadsDir = (ctx: Ctx): string => path.join(ctx.config.dataDir, "uploads");

/**
 * Stores an uploaded photo. The client always re-encodes pictures to JPEG
 * before sending, so the server accepts JPEG only and checks the file's own
 * signature rather than trusting the declared type or any file name. The stored
 * name is random and chosen by the server.
 */
export function savePhoto(ctx: Ctx, userId: number, data: Buffer): string {
  if (data.length === 0) throw badRequest("That photo was empty. Please choose another.");
  if (data.length > MAX_PHOTO_BYTES) {
    throw badRequest("That photo is too large. Please choose a smaller one.");
  }
  const isJpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (!isJpeg) throw badRequest("Please choose a photo (JPEG, PNG or HEIC from your camera roll).");

  const id = randomToken(16);
  mkdirSync(uploadsDir(ctx), { recursive: true });
  writeFileSync(path.join(uploadsDir(ctx), `${id}.jpg`), data, { flag: "wx" });
  ctx.db.run(
    "INSERT INTO photos (id, uploader_id, size_bytes, created_at) VALUES (?, ?, ?, ?)",
    id,
    userId,
    data.length,
    now(),
  );
  return id;
}

/**
 * Path of a stored photo, if this person may see it:
 *   - their own uploads;
 *   - the photo of an item that is listed or paused (visible to all members);
 *   - condition photos, only for the two people in that loan.
 * The id is looked up in the database, never used to build a path directly.
 */
export function photoPath(ctx: Ctx, userId: number, id: string): string {
  const row = ctx.db.get<{ id: string; uploader_id: number }>(
    "SELECT id, uploader_id FROM photos WHERE id = ?",
    id,
  );
  if (!row) throw notFound("photo");
  const allowed =
    row.uploader_id === userId ||
    ctx.db.get("SELECT 1 FROM items WHERE photo_id = ? AND status <> 'removed'", id) !== undefined ||
    ctx.db.get(
      `SELECT 1 FROM condition_checks c
         JOIN loans l ON l.id = c.loan_id
         JOIN items i ON i.id = l.item_id
       WHERE c.photo_id = ? AND (l.borrower_id = ? OR i.owner_id = ?)`,
      id,
      userId,
      userId,
    ) !== undefined;
  if (!allowed) throw notFound("photo");
  return path.join(uploadsDir(ctx), `${row.id}.jpg`);
}

export function deleteAllPhotos(ctx: Ctx): void {
  rmSync(uploadsDir(ctx), { recursive: true, force: true });
}
