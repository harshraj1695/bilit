import Database from "better-sqlite3";
import { z } from "zod";
import { createHash, randomUUID } from "node:crypto";
import { readFile, copyFile, chmod, rename, unlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Application } from "./application";
import { AppError } from "../auth/auth";
const manifestSchema = z.object({
  format: z.literal("lalita-full-installation"),
  version: z.literal(1),
  schema: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  encrypted: z.literal(false),
});
export async function stageRestore(directory: string, destination: string) {
  const manifest = manifestSchema.parse(
    JSON.parse(await readFile(join(directory, "manifest.json"), "utf8")),
  );
  const source = join(directory, "database.sqlite"),
    stage = `${destination}.restore-${randomUUID()}`;
  await copyFile(source, stage);
  await chmod(stage, 0o600);
  try {
    if (
      createHash("sha256")
        .update(await readFile(stage))
        .digest("hex") !== manifest.sha256
    )
      throw new AppError("BACKUP", "Backup checksum mismatch");
    const candidate = new Database(stage, {
      readonly: true,
      fileMustExist: true,
    });
    try {
      if (
        candidate.pragma("integrity_check", { simple: true }) !== "ok" ||
        (candidate.pragma("foreign_key_check") as unknown[]).length
      )
        throw new AppError(
          "BACKUP",
          "Backup database failed integrity validation",
        );
      if (
        candidate.pragma("user_version", { simple: true }) !== manifest.schema
      )
        throw new AppError("BACKUP", "Unsupported backup schema");
      const tables = candidate
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all() as { name: string }[];
      for (const required of [
        "installation_owners",
        "businesses",
        "users",
        "invoices",
        "variants",
        "audit_events",
      ])
        if (!tables.some((t) => t.name === required))
          throw new AppError("BACKUP", "Backup schema is incomplete");
      if (
        !candidate.prepare("SELECT id FROM installation_owners LIMIT 1").get()
      )
        throw new AppError("BACKUP", "Backup has no installation owner");
    } finally {
      candidate.close();
    }
    return stage;
  } catch (error) {
    await unlink(stage).catch(() => {});
    throw error;
  }
}
export async function restoreInstallation(
  app: Application,
  directory: string,
  livePath: string,
  owner: { username: string; password: string },
) {
  await app.auth.owner(owner);
  const stage = await stageRestore(directory, livePath);
  const before = join(
    dirname(livePath),
    `pre-restore-${Date.now()}-${randomUUID().slice(0, 8)}.sqlite`,
  );
  try {
    await app.db.backup(before);
    await chmod(before, 0o600);
  } catch (error) {
    await unlink(stage).catch(() => {});
    throw error;
  }
  app.auth.logout();
  app.db.pragma("wal_checkpoint(TRUNCATE)");
  app.db.close();
  const rollback = `${livePath}.rollback-${randomUUID()}`;
  try {
    await rename(livePath, rollback);
    try {
      await rename(stage, livePath);
    } catch (error) {
      await rename(rollback, livePath);
      throw error;
    }
    // Rollback and pre-restore copies are intentionally retained for operator recovery.
  } catch (error) {
    throw new AppError(
      "RESTORE_RESTART",
      `Restore did not complete. Restart the application; previous data is retained. ${error instanceof Error ? error.name : ""}`,
    );
  }
  return { preRestore: before };
}
