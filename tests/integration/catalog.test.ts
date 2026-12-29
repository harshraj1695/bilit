import { it, expect } from "vitest";
import { openDatabase } from "../../src/main/db/database";
import { Application } from "../../src/main/services/application";
import Database from "better-sqlite3";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = "src/main/db/migrations";
it("upgrades a v1 shop with a readable pre-migration snapshot", () => {
  const folder = mkdtempSync(join(tmpdir(), "catalog-"));
  try {
    const path = join(folder, "test.sqlite"),
      old = new Database(path);
    old.exec(readFileSync(join(dir, "001.sql"), "utf8"));
    old.pragma("user_version=1");
    old
      .prepare(
        "INSERT INTO businesses(id,code,name,address,created_at) VALUES(?,?,?,?,?)",
      )
      .run("1", "SH", "Test", "", "now");
    old.close();
    const db = openDatabase(path, dir);
    expect(db.pragma("user_version", { simple: true })).toBe(3);
    expect(db.prepare("select code from businesses").get()).toEqual({
      code: "SH",
    });
    db.close();
    const backup = new Database(
      join(
        folder,
        readdirSync(folder).find((f) => f.includes("pre-v2"))!,
      ),
      { readonly: true },
    );
    expect(backup.pragma("user_version", { simple: true })).toBe(1);
    backup.close();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
it("rolls back duplicate imports and protects archived stock", async () => {
  const db = openDatabase(":memory:", dir),
    app = new Application(db);
  try {
    const owner = { username: "test", password: "synthetic-test-pass" };
    await app.invoke("setup", {
      owner,
      shop: { ...owner, name: "Test", address: "", code: "AA" },
    });
    await app.invoke("login", { ...owner, businessCode: "AA" });
    const row = {
      article: "X",
      name: "Test",
      brand: "",
      hsn: "",
      sizeSystem: "EU",
      colors: ["Blue"],
      sizes: ["40", "41"],
      openingStock: 5,
      reorderPoint: 1,
      pricePaise: 100,
      costPaise: 50,
    };
    await expect(
      app.invoke("importRows", { rows: [row, row] }),
    ).rejects.toThrow("Row 3");
    expect(await app.invoke("search", { query: "" })).toHaveLength(0);
    await app.invoke("importRows", { rows: [row] });
    const [v, w] = await app.invoke("search", { query: "" });
    const data = {
      id: v.id,
      price: 120,
      mrp: 130,
      active: true,
      category: "Boots",
      ean: "4006381333931",
      reorder: 2,
    };
    await expect(
      app.invoke("editVariant", { ...data, ean: "4006381333932" }),
    ).rejects.toThrow();
    await app.invoke("editVariant", data);
    expect((await app.invoke("search", { query: data.ean }))[0].barcode).toBe(
      v.barcode,
    );
    await expect(
      app.invoke("editVariant", { ...data, id: w.id }),
    ).rejects.toThrow();
    await expect(
      app.invoke("stock", {
        variantId: v.id,
        expected: 3,
        quantity: 1,
        kind: "adjustment",
        costPaise: 0,
        reason: "count",
      }),
    ).rejects.toThrow("Stock changed");
    await app.invoke("editVariant", { ...data, active: false });
    expect(await app.invoke("search", { query: data.ean })).toHaveLength(0);
    expect(
      await app.invoke("search", { query: data.ean, includeInactive: true }),
    ).toHaveLength(1);
    const bill = await app.invoke("checkout", {
      key: crypto.randomUUID(),
      items: [{ variantId: w.id, quantity: 2, discountPaise: 0 }],
      orderDiscountPaise: 0,
      customer: "",
      payments: [{ method: "cash", amountPaise: 200 }],
    });
    await app.invoke("editVariant", {
      ...data,
      id: w.id,
      ean: null,
      active: false,
    });
    await app.invoke("returnSale", {
      key: crypto.randomUUID(),
      invoiceId: bill.id,
      reason: "size",
      method: "cash",
      items: [{ itemId: bill.items[0].id, quantity: 1, sellable: true }],
    });
    expect(
      await app.invoke("report", { from: "2000-01-01", to: "2099-12-31" }),
    ).toEqual({
      sales: 200,
      refunds: 100,
      margin: 50,
      stock: 450,
      payments: [{ method: "cash", amount: 100 }],
    });
  } finally {
    db.close();
  }
});
