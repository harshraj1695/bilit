import { beforeEach, afterEach, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { openDatabase, type DB } from "../../src/main/db/database";
import { Application } from "../../src/main/services/application";
import { configureWorkbook } from "../../src/main/services/workbook-sync";
let db: DB, app: Application;
const owner = { username: "device-owner", password: "test-owner-password!" };
const shop = {
  code: "SHOP-A",
  name: "Synthetic Footwear",
  address: "Test address",
  username: "admin",
  password: "test-admin-password!",
};
beforeEach(async () => {
  db = openDatabase(":memory:", "src/main/db/migrations");
  app = new Application(db);
  await app.invoke("setup", { owner, shop });
  await app.invoke("login", {
    businessCode: shop.code,
    username: shop.username,
    password: shop.password,
  });
});
afterEach(() => db.close());
async function catalog() {
  await app.invoke("createProduct", {
    name: "Test shoe",
    article: "TEST-1",
    brand: "Synthetic",
    hsn: "",
    sizeSystem: "UK/India",
    sizes: ["6", "7", "8", "9", "10"],
    colors: ["Black", "Tan"],
    pricePaise: 10001,
    costPaise: 5000,
    openingStock: 3,
    reorderPoint: 1,
  });
  return app.invoke("search", { query: "" });
}
it("creates distinct matrix variants and reconciles opening movements", async () => {
  const variants = await catalog();
  expect(variants).toHaveLength(10);
  expect(new Set(variants.map((v) => v.barcode)).size).toBe(10);
  expect(
    db.prepare("SELECT SUM(quantity) n FROM stock_movements").get(),
  ).toEqual({ n: 30 });
});
it("commits once, validates idempotency payload, snapshots prices and returns exactly the original total", async () => {
  const [v] = await catalog();
  const request = {
    key: randomUUID(),
    items: [{ variantId: v.id, quantity: 3, discountPaise: 1 }],
    orderDiscountPaise: 1,
    customer: "",
    payments: [{ method: "cash" as const, amountPaise: 30001, reference: "" }],
  };
  const invoice = await app.invoke("checkout", request);
  expect((await app.invoke("checkout", request)).id).toBe(invoice.id);
  expect((await app.invoke("search", { query: v.barcode }))[0].quantity).toBe(
    0,
  );
  await expect(
    app.invoke("checkout", { ...request, customer: "changed" }),
  ).rejects.toThrow("different request");
  let refunded = 0;
  for (let i = 0; i < 3; i++)
    refunded += (
      await app.invoke("returnSale", {
        invoiceId: invoice.id,
        key: randomUUID(),
        reason: "Test return",
        items: [{ itemId: invoice.items[0].id, quantity: 1, sellable: true }],
        method: "cash",
      })
    ).amountPaise;
  expect(refunded).toBe(30001);
  expect((await app.invoke("search", { query: v.barcode }))[0].quantity).toBe(
    3,
  );
  await expect(
    app.invoke("returnSale", {
      invoiceId: invoice.id,
      key: randomUUID(),
      reason: "Too much",
      items: [{ itemId: invoice.items[0].id, quantity: 1, sellable: true }],
      method: "cash",
    }),
  ).rejects.toThrow("remaining");
  expect(() => db.prepare("UPDATE invoices SET total_paise=0").run()).toThrow(
    "immutable",
  );
  await app.invoke("saveProfile", {
    name: "New name",
    address: "New",
    mobile: "",
    footer: "",
    discountLimitBps: 1000,
  });
  expect((await app.invoke("invoice", { id: invoice.id })).seller.name).toBe(
    shop.name,
  );
});
it("rolls back invalid payments and overselling without consuming sequence", async () => {
  const [v] = await catalog();
  const request = {
    key: randomUUID(),
    items: [{ variantId: v.id, quantity: 1, discountPaise: 0 }],
    orderDiscountPaise: 0,
    customer: "",
    payments: [{ method: "upi", amountPaise: 1 }],
  };
  await expect(app.invoke("checkout", request)).rejects.toThrow("Payments");
  await expect(
    app.invoke("checkout", {
      ...request,
      items: [{ variantId: v.id, quantity: 4, discountPaise: 0 }],
    }),
  ).rejects.toThrow("Insufficient");
  expect(db.prepare("SELECT COUNT(*) n FROM invoice_sequences").get()).toEqual({
    n: 0,
  });
  expect((await app.invoke("search", { query: v.barcode }))[0].quantity).toBe(
    3,
  );
});
it("denies biller admin actions, hides cost and rejects excessive discounts", async () => {
  const [v] = await catalog();
  await app.invoke("createUser", {
    username: "biller",
    password: "test-biller-password!",
    role: "biller",
  });
  await app.invoke("login", {
    businessCode: shop.code,
    username: "biller",
    password: "test-biller-password!",
  });
  expect((await app.invoke("search", { query: "" }))[0]).not.toHaveProperty(
    "cost_paise",
  );
  for (const action of ["dashboard", "staff", "audit"] as const)
    await expect(app.invoke(action, {})).rejects.toThrow("not permitted");
  await expect(
    app.invoke("quote", {
      items: [{ variantId: v.id, quantity: 1, discountPaise: 2000 }],
      orderDiscountPaise: 0,
    }),
  ).rejects.toThrow("limit");
});
it("isolates shops and rejects direct cross-shop IDs and stale generations", async () => {
  const [v] = await catalog();
  const session = app.auth.session();
  await app.invoke("createShop", {
    owner,
    shop: { ...shop, code: "SHOP-B", name: "Other shop" },
  });
  await app.invoke("login", {
    businessCode: "SHOP-B",
    username: shop.username,
    password: shop.password,
  });
  expect(await app.invoke("search", { query: "" })).toEqual([]);
  expect(() => app.auth.assertGeneration(session.generation)).toThrow(
    "Account changed",
  );
  await expect(
    app.invoke("stock", {
      variantId: v.id,
      quantity: 1,
      costPaise: 0,
      reason: "Cross shop",
      kind: "receipt",
    }),
  ).rejects.toThrow("not found");
  await expect(
    app.invoke("quote", {
      items: [{ variantId: v.id, quantity: 1, discountPaise: 0 }],
      orderDiscountPaise: 0,
    }),
  ).rejects.toThrow("not found");
});
it("rejects forged authority, negative quantities and duplicate variants", async () => {
  await expect(
    app.invoke("search", { query: "", businessId: "forged" }),
  ).rejects.toThrow();
  const [v] = await catalog();
  await expect(
    app.invoke("quote", {
      items: [{ variantId: v.id, quantity: -1, discountPaise: 0 }],
      orderDiscountPaise: 0,
    }),
  ).rejects.toThrow();
  await expect(
    app.invoke("quote", {
      items: [
        { variantId: v.id, quantity: 1, discountPaise: 0 },
        { variantId: v.id, quantity: 1, discountPaise: 0 },
      ],
      orderDiscountPaise: 0,
    }),
  ).rejects.toThrow("Duplicate");
});
it("computes weighted average stock cost", async () => {
  const [v] = await catalog();
  await app.invoke("stock", {
    variantId: v.id,
    quantity: 1,
    costPaise: 6000,
    reason: "Purchase",
    kind: "receipt",
  });
  expect((await app.invoke("search", { query: v.barcode }))[0].cost_paise).toBe(
    5250,
  );
});

it("keeps the configured three-sheet workbook in sync after inventory and sales", async () => {
  const [v] = await catalog();
  const folder = await mkdtemp(join(tmpdir(), "lalita-workbook-sync-"));
  const path = join(folder, "shop.xlsx");
  try {
    expect((await configureWorkbook(app, path)).state).toBe("synced");
    await app.invoke("stock", {
      variantId: v.id,
      quantity: 1,
      costPaise: 6000,
      reason: "Purchase",
      kind: "receipt",
    });
    await app.invoke("checkout", {
      key: randomUUID(),
      items: [{ variantId: v.id, quantity: 2, discountPaise: 0 }],
      orderDiscountPaise: 0,
      customer: "",
      payments: [{ method: "cash", amountPaise: 20002, reference: "" }],
    });

    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(path);
    expect(book.worksheets.map((sheet) => sheet.name)).toEqual([
      "Inventory",
      "Sales",
      "Current_Inventory",
    ]);
    const inventory = book.getWorksheet("Inventory")!;
    const sales = book.getWorksheet("Sales")!;
    const current = book.getWorksheet("Current_Inventory")!;
    expect(inventory.rowCount).toBe(4); // Header and three stock movements.
    expect(sales.rowCount).toBe(2); // Header and finalized sale line.
    expect(current.getRow(2).getCell(10).value).toBe(2);
    expect((await app.invoke("workbookSyncStatus", {})).state).toBe("synced");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

it("rolls back every checkout side effect when a write fails mid-transaction", async () => {
  const [v] = await catalog();
  db.exec(
    "CREATE TRIGGER test_fail_payment BEFORE INSERT ON payments BEGIN SELECT RAISE(ABORT,'injected write failure'); END;",
  );
  await expect(
    app.invoke("checkout", {
      key: randomUUID(),
      items: [{ variantId: v.id, quantity: 1, discountPaise: 0 }],
      orderDiscountPaise: 0,
      customer: "",
      payments: [{ method: "cash", amountPaise: 10001, reference: "" }],
    }),
  ).rejects.toThrow("injected");
  expect(db.prepare("SELECT COUNT(*) n FROM invoices").get()).toEqual({ n: 0 });
  expect(db.prepare("SELECT COUNT(*) n FROM invoice_sequences").get()).toEqual({
    n: 0,
  });
  expect(
    db
      .prepare("SELECT COUNT(*) n FROM stock_movements WHERE kind='sale'")
      .get(),
  ).toEqual({ n: 0 });
  expect((await app.invoke("search", { query: v.barcode }))[0].quantity).toBe(
    3,
  );
});

it("enforces business-qualified foreign keys independently of service authorization", async () => {
  const [v] = await catalog();
  await app.invoke("createShop", { owner, shop: { ...shop, code: "SHOP-B" } });
  const business = db
    .prepare("SELECT id FROM businesses WHERE code=?")
    .get("SHOP-B") as { id: string };
  expect(() =>
    db
      .prepare("INSERT INTO stock_balances VALUES(?,?,?,?)")
      .run(business.id, v.id, 1, 0),
  ).toThrow("FOREIGN KEY");
});

it("persists failed-login backoff and does not establish a session", async () => {
  for (let i = 0; i < 5; i++)
    await expect(
      app.invoke("login", {
        businessCode: shop.code,
        username: shop.username,
        password: "wrong-password",
      }),
    ).rejects.toThrow("Invalid");
  const restarted = new Application(db);
  await expect(
    restarted.invoke("login", {
      businessCode: shop.code,
      username: shop.username,
      password: shop.password,
    }),
  ).rejects.toThrow("Too many");
  expect(() => restarted.auth.session()).toThrow("sign in");
});

it("cancels an in-flight sign-in when logout occurs", async () => {
  const login = app.invoke("login", {
    businessCode: shop.code,
    username: shop.username,
    password: shop.password,
  });
  app.auth.logout();
  await expect(login).rejects.toThrow("canceled");
  expect(() => app.auth.session()).toThrow("sign in");
});
