import { it, expect } from "vitest";
import { Application } from "../../src/main/services/application";
import { openDatabase } from "../../src/main/db/database";
import { expired } from "../../src/main/services/schedule";
import { receiptHtml } from "../../src/main/services/documents";
const owner = { username: "device", password: "test-password-123" };
it("scopes contacts and printer settings, preserves GST breakdowns and consumes recovery codes", async () => {
  const db = openDatabase(":memory:", "src/main/db/migrations"),
    app = new Application(db);
  try {
    const shop = {
      code: "AA",
      username: "staff",
      password: "staff-password-123",
      name: "Test",
      address: "Test address",
    };
    await app.invoke("setup", { owner, shop });
    const login = {
      businessCode: "AA",
      username: shop.username,
      password: shop.password,
    };
    await app.invoke("login", login);
    await app.invoke("createProduct", {
      article: "S1",
      name: "Shoe",
      brand: "",
      hsn: "6403",
      sizeSystem: "EU",
      sizes: ["40"],
      colors: ["Tan"],
      pricePaise: 10000,
      costPaise: 5000,
      openingStock: 2,
      reorderPoint: 1,
    });
    const [v] = await app.invoke("search", { query: "" });
    await app.invoke("saveContact", {
      kind: "supplier",
      name: "Fixture",
      address: "",
      gstin: "",
      mobile: "",
      active: true,
    });
    const [supplier] = await app.invoke("contacts", {
      kind: "supplier",
      query: "Fix",
    });
    await app.invoke("stock", {
      kind: "receipt",
      supplier: supplier.id,
      quantity: 1,
      costPaise: 5000,
      variantId: v.id,
      reason: "PO1",
    });
    await app.invoke("savePrinter", {
      kind: "receipt",
      width: 58,
      height: 250,
      printer: "test",
      margin: 3,
      theme: true,
      auto: true,
    });
    await app.invoke("saveTax", { gstin: "27ABCDE1234F1Z5", inclusive: false });
    const cart = {
      items: [{ variantId: v.id, quantity: 1, discountPaise: 0 }],
      orderDiscountPaise: 0,
    };
    await expect(app.invoke("quote", cart)).rejects.toThrow("HSN");
    await app.invoke("addRate", {
      hsn: "6403",
      effective: "2020-01-01",
      bps: 1000,
    });
    expect((await app.invoke("quote", cart)).tax?.lines[0].cgst).toBe(500);
    const sale = await app.invoke("checkout", {
      ...cart,
      key: crypto.randomUUID(),
      destination: { state: "29", gstin: "", address: "Test address" },
      customer: "Test",
      payments: [{ method: "upi", amountPaise: 11000 }],
    });
    await app.invoke("saveTax", { gstin: "", inclusive: true });
    expect(
      receiptHtml(await app.invoke("invoice", { id: sale.id }), 80, 200),
    ).toContain("IGST ₹10.00");
    await app.invoke("createShop", { owner, shop: { ...shop, code: "BB" } });
    await app.invoke("login", { ...login, businessCode: "BB" });
    expect(
      await app.invoke("contacts", { kind: "supplier", query: "" }),
    ).toHaveLength(0);
    await expect(app.invoke("saveContact", supplier)).rejects.toThrow();
    expect(await app.invoke("printProfile", { kind: "receipt" })).toBeNull();
    const { code } = await app.invoke("issueCode", { owner });
    const recovery = {
      username: owner.username,
      code,
      password: "replacement-pass-123",
    };
    await app.invoke("recover", recovery);
    await expect(app.invoke("recover", recovery)).rejects.toThrow();
    await app.auth.owner(recovery);
  } finally {
    db.close();
  }
});
it("keeps recent days and older weekly snapshots", () => {
  const dates = Array.from({ length: 100 }, (_, n) => ({
    name: String(n),
    day: new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10),
  }));
  const remove = expired(dates, dates[99].day);
  expect(remove).toContain(dates[0]);
  expect(remove).not.toContain(dates[70]);
  expect(remove.length).toBeGreaterThan(60);
  expect(remove.length).toBeLessThan(65);
});
it("runs daily once per India date, preserves unrelated files and retries missing storage", async () => {
  const { Schedule } = await import("../../src/main/services/schedule");
  const fs = await import("node:fs/promises");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const dir = await fs.mkdtemp(join(tmpdir(), "daily-"));
  const db = openDatabase(join(dir, "live.sqlite"), "src/main/db/migrations");
  try {
    const app = new Application(db);
    const folder = join(dir, "drive"),
      scheduler = new Schedule(app);
    scheduler.configure(folder);
    const first = new Date("2026-01-01T00:00:00Z");
    await scheduler.tick(first);
    expect(scheduler.status().status).toContain("failed");
    await fs.mkdir(folder);
    await fs.writeFile(join(folder, "personal.txt"), "safe");
    await scheduler.tick(first);
    await new Schedule(app).tick(first);
    expect(await fs.readdir(folder)).toHaveLength(2);
    await scheduler.tick(new Date("2026-06-01T00:00:00Z"));
    expect(await fs.readdir(folder)).toHaveLength(2);
    expect(await fs.readFile(join(folder, "personal.txt"), "utf8")).toBe(
      "safe",
    );
  } finally {
    db.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
});
