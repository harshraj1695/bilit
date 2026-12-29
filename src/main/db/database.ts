import Database from "better-sqlite3";
import { readFileSync, chmodSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
export type DB = Database.Database;
export function openDatabase(path: string, migrationDir: string): DB {
  const db = new Database(path);
  if (path !== ":memory:") chmodSync(path, 0o600);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  const version = Number(db.pragma("user_version", { simple: true }));
  if (version > 3) {
    db.close();
    throw new Error("Database is newer than this application");
  }
  if (version > 0 && version < 3 && path !== ":memory:") {
    const snapshot =
      path + ".pre-v" + (version + 1) + "-" + randomUUID() + ".sqlite";
    db.prepare("VACUUM INTO ?").run(snapshot);
    chmodSync(snapshot, 0o600);
  }
  if (version < 1)
    db.transaction(() => {
      db.exec(readFileSync(join(migrationDir, "001.sql"), "utf8"));
      db.pragma("user_version = 1");
    })();
  if (version < 2)
    db.transaction(() => {
      db.exec(readFileSync(join(migrationDir, "002.sql"), "utf8"));
      db.pragma("user_version=2");
    })();
  if (version < 3)
    db.transaction(() => {
      db.exec(readFileSync(join(migrationDir, "003.sql"), "utf8"));
      db.pragma("user_version=3");
    })();
  return db;
}
