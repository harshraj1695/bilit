import { it, expect } from "vitest";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import ExcelJS from "exceljs";
import { openDatabase } from "../../src/main/db/database";
import { Application } from "../../src/main/services/application";
import {
  exportWorkbook,
  backupInstallation,
} from "../../src/main/services/exports";
import {
  stageRestore,
  restoreInstallation,
} from "../../src/main/services/restore";
it("exports scoped text-safe workbook and restores a verified online snapshot", async () => {
  const dir = await mkdtemp(join(tmpdir(), "lalita-portability-"));
  const live = join(dir, "live.sqlite");
  const db = openDatabase(live, "src/main/db/migrations"),
    app = new Application(db);
  const owner = { username: "owner", password: "test-owner-password!" },
    shop = {
      code: "ONE",
      name: '=HYPERLINK("bad")',
      address: "",
      username: "admin",
      password: "test-admin-password!",
    };
  try {
    await app.invoke("setup", { owner, shop });
    await app.invoke("login", {
      businessCode: shop.code,
      username: shop.username,
      password: shop.password,
    });
    await app.invoke("createShop", {
      owner,
      shop: { ...shop, code: "TWO", name: "Other private shop" },
    });
    const path = join(dir, "shop.xlsx");
    await exportWorkbook(app, path, false);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(path);
    expect(workbook.getWorksheet("Business")!.getCell("A2").value).toBe(
      shop.name,
    );
    expect(workbook.getWorksheet("Business")!.getCell("A2").type).toBe(
      ExcelJS.ValueType.String,
    );
    const values = JSON.stringify(workbook.model);
    expect(values).not.toContain("password_hash");
    expect(values).not.toContain("Other private shop");
    const backup = await backupInstallation(app, dir, owner);
    const staged = await stageRestore(backup, live);
    expect((await readFile(staged)).length).toBeGreaterThan(0);
    await app.invoke("saveProfile", {
      name: "Changed after backup",
      address: "",
      mobile: "",
      footer: "",
      discountLimitBps: 1000,
    });
    await restoreInstallation(app, backup, live, owner);
    const restored = openDatabase(live, "src/main/db/migrations");
    try {
      expect(
        restored.prepare("SELECT COUNT(*) n FROM businesses").get(),
      ).toEqual({ n: 2 });
      expect(
        restored.prepare("SELECT name FROM businesses WHERE code=?").get("ONE"),
      ).toEqual({ name: shop.name });
    } finally {
      restored.close();
    }
    const manifest = JSON.parse(
      await readFile(join(backup, "manifest.json"), "utf8"),
    ) as { sha256: string };
    manifest.sha256 = "0".repeat(64);
    await writeFile(join(backup, "manifest.json"), JSON.stringify(manifest));
    await expect(stageRestore(backup, live)).rejects.toThrow("checksum");
  } finally {
    if (db.open) db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
