import {
  readFileSync,
  writeFileSync,
  existsSync,
  renameSync,
  lstatSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { join, basename } from "node:path";
import { snapshot } from "./exports";
import type { Application } from "./application";
import { AppError } from "../auth/auth";
type Entry = { name: string; day: string };
export function expired(entries: Entry[], today: string) {
  const weeks = new Set<number>();
  return [...entries].reverse().filter(({ day }) => {
    const days = Math.floor(Date.parse(day) / 86400000),
      age = Math.floor(Date.parse(today) / 86400000) - days,
      week = Math.floor((days + 3) / 7);
    const keep = age < 30 || (age < 84 && !weeks.has(week));
    weeks.add(week);
    return !keep;
  });
}
export class Schedule {
  busy = false;
  private file: string;
  private state: { folder: string; entries: Entry[]; error: string } = {
    folder: "",
    entries: [],
    error: "",
  };
  constructor(private app: Application) {
    this.file = app.db.name + ".schedule";
    if (existsSync(this.file))
      try {
        this.state = JSON.parse(readFileSync(this.file, "utf8"));
      } catch {
        this.state.error = "Schedule unreadable. Configure again.";
      }
  }
  private save() {
    writeFileSync(this.file + ".tmp", JSON.stringify(this.state), {
      mode: 0o600,
    });
    renameSync(this.file + ".tmp", this.file);
  }
  configure(folder: string) {
    if (this.busy) throw new AppError("BUSY", "Backup running");
    if (this.state.folder !== folder)
      this.state = { folder, entries: [], error: "" };
    this.save();
  }
  status() {
    const { folder, entries, error } = this.state;
    return {
      status: folder
        ? [
            folder,
            "Last local copy " + (entries.at(-1)?.day ?? "pending"),
            entries.length + " retained",
            error,
          ].join(" · ")
        : error || "Disabled",
    };
  }
  async tick(now = new Date()) {
    const { folder, entries } = this.state,
      day = new Date(now.getTime() + 19800000).toISOString().slice(0, 10);
    if (!folder || this.busy || entries.at(-1)?.day === day) return;
    this.busy = true;
    try {
      const dest = await snapshot(this.app, folder);
      entries.push({ day, name: basename(dest) });
      this.state.error = "";
      this.save();
      for (const item of expired(entries, day)) {
        if (!/^lalita-backup-[0-9TZ.-]+-[a-f0-9]{8}$/.test(item.name)) continue;
        const path = join(folder, item.name);
        if (existsSync(path)) {
          if (!lstatSync(path).isDirectory()) continue;
          const manifest = join(path, "manifest.json");
          if (
            !existsSync(manifest) ||
            JSON.parse(readFileSync(manifest, "utf8")).format !==
              "lalita-full-installation"
          )
            continue;
          unlinkSync(join(path, "database.sqlite"));
          unlinkSync(manifest);
          try {
            rmdirSync(path);
          } catch {
            /* Keep unrelated files. */
          }
        }
        entries.splice(entries.indexOf(item), 1);
      }
      this.save();
    } catch {
      this.state.error =
        "Backup or retention failed. Check folder access and disk space.";
      this.save();
    } finally {
      this.busy = false;
    }
  }
}
