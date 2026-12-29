import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { rename, unlink } from "node:fs/promises";
import type { Application } from "./application";
import { AppError } from "../auth/auth";
type Target = { path: string; state: string; tail: Promise<void> };
const targets = new WeakMap<Application, Map<string, Target>>();
function target(app: Application, id: string) {
  let map = targets.get(app);
  if (!map) {
    map = new Map();
    targets.set(app, map);
  }
  let entry = map.get(id);
  if (!entry) {
    const file = app.db.name + ".workbooks";
    const path =
      !app.db.memory && existsSync(file)
        ? (JSON.parse(readFileSync(file, "utf8"))[id] as string) || ""
        : "";
    entry = {
      path,
      state: path ? "pending" : "disabled",
      tail: Promise.resolve(),
    };
    map.set(id, entry);
  }
  return entry;
}
export function status(app: Application) {
  const { state, path } = target(app, app.auth.session(true).businessId);
  return { state, path };
}
export async function configureWorkbook(app: Application, path: string) {
  const s = app.auth.session(true),
    id = s.businessId,
    t = target(app, id);
  if (path && !path.toLowerCase().endsWith(".xlsx"))
    throw new AppError("FILE", "Choose an XLSX file");
  if (!app.db.memory) {
    const file = app.db.name + ".workbooks";
    const data = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, string>)
      : {};
    if (
      path &&
      Object.entries(data).some(
        ([key, value]) =>
          key !== id && value.toLowerCase() === path.toLowerCase(),
      )
    )
      throw new AppError("FILE", "Choose a separate workbook for each shop");
    data[id] = path;
    writeFileSync(file, JSON.stringify(data), { mode: 0o600 });
  }
  t.path = path;
  t.state = path ? "pending" : "disabled";
  await refresh(app, id);
  app.auth.assertGeneration(s.generation);
  return status(app);
}
export async function refresh(app: Application, id: string) {
  const t = target(app, id),
    path = t.path;
  if (!path) return;
  t.state = "pending";
  t.tail = t.tail.then(async () => {
    if (t.path !== path) return;
    const tmp = path + "." + randomUUID() + ".tmp";
    try {
      const book = new ExcelJS.Workbook();
      const sheets = {
        Inventory:
          "SELECT source_id,kind,min(created_at) AS time,sum(quantity) AS pairs,count(*) AS variants FROM stock_movements WHERE business_id=? GROUP BY kind,source_id ORDER BY min(rowid)",
        Sales:
          "SELECT i.invoice_no,i.created_at,l.sku,l.name,l.quantity,l.discount_paise,l.total_paise FROM invoice_items l JOIN invoices i ON i.business_id=l.business_id AND i.id=l.invoice_id WHERE i.business_id=? ORDER BY l.rowid",
        Current_Inventory:
          "SELECT v.sku,p.article,p.name,v.size_system,v.size_label,v.color,v.barcode,v.price_paise,b.cost_paise,b.quantity,v.active,v.ean,v.category,v.mrp FROM variants v JOIN products p ON p.id=v.product_id AND p.business_id=v.business_id JOIN stock_balances b ON b.variant_id=v.id AND b.business_id=v.business_id WHERE v.business_id=? ORDER BY p.name,v.size_label,v.rowid",
      };
      for (const [name, sql] of Object.entries(sheets)) {
        const query = app.db.prepare(sql);
        const sheet = book.addWorksheet(name, {
          views: [{ state: "frozen", ySplit: 1 }],
        });
        sheet.columns = query
          .columns()
          .map(({ name }) => ({ header: name, key: name, width: 24 }));
        sheet.addRows(query.all(id));
      }
      await book.xlsx.writeFile(tmp);
      if (t.path !== path) {
        await unlink(tmp);
        return;
      }
      await rename(tmp, path);
      t.state = "synced";
    } catch {
      if (t.path === path) t.state = "failed";
      await unlink(tmp).catch(() => {});
    }
  });
  await t.tail;
}
