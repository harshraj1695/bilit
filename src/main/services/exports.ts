import ExcelJS from "exceljs";
import { randomUUID, createHash } from "node:crypto";
import { readFile, writeFile, rename, mkdir, chmod } from "node:fs/promises";
import { join } from "node:path";
import type { Application } from "./application";
const tables: Record<string, string> = {
  Products: "products",
  Variants_Stock: "variants",
  Stock_Movements: "stock_movements",
  Sales: "invoices",
  Sale_Items: "invoice_items",
  Payments: "payments",
  Returns: "returns",
};
export async function exportWorkbook(
  app: Application,
  path: string,
  includePersonalData: boolean,
) {
  const s = app.auth.session(true),
    book = new ExcelJS.Workbook();
  book.creator = "Lalita POS";
  book.created = new Date();
  const sheets = app.db.transaction(() => {
    const result: Record<string, Record<string, unknown>[]> = {
      Business: [
        {
          ...app.billing.profile(),
          business_id: s.businessId,
          schema_version: 3,
          exported_at: new Date().toISOString(),
          personal_data: includePersonalData ? "included" : "redacted",
        },
      ],
    };
    for (const [sheet, table] of Object.entries(tables)) {
      const rows = app.db
        .prepare(`SELECT * FROM ${table} WHERE business_id=?`)
        .all(s.businessId) as Record<string, unknown>[];
      result[sheet] = rows.map((row) => {
        const r = { ...row };
        delete r.request_json;
        if (!includePersonalData) {
          delete r.customer;
          delete r.reference;
        }
        return r;
      });
    }
    result.Purchases = app.db
      .prepare(
        "SELECT p.source_id,m.created_at,m.variant_id,m.quantity,m.cost_paise,p.contact_id FROM purchases p JOIN stock_movements m ON m.source_id=p.source_id AND m.business_id=p.business_id WHERE p.business_id=?",
      )
      .all(s.businessId) as Record<string, unknown>[];
    if (includePersonalData)
      for (const kind of ["supplier", "customer"])
        result[kind === "supplier" ? "Suppliers" : "Customers"] = app.db
          .prepare("SELECT * FROM contacts WHERE business_id=? AND kind=?")
          .all(s.businessId, kind) as Record<string, unknown>[];
    result.GST_Sales = app.db
      .prepare(
        "SELECT i.invoice_no,i.created_at,json_extract(j.value,'$.hsn') hsn,json_extract(j.value,'$.bps') rate_bps,json_extract(j.value,'$.taxable') taxable_paise,json_extract(j.value,'$.cgst') cgst_paise,json_extract(j.value,'$.sgst') sgst_paise,json_extract(j.value,'$.igst') igst_paise FROM tax_sales t JOIN invoices i ON i.business_id=t.business_id AND i.id=t.invoice_id,json_each(t.snapshot,'$.lines') j WHERE t.business_id=?",
      )
      .all(s.businessId) as Record<string, unknown>[];
    result.HSN_Summary = app.db
      .prepare(
        "SELECT json_extract(j.value,'$.hsn') hsn,json_extract(j.value,'$.bps') rate_bps,sum(json_extract(j.value,'$.taxable')) taxable_paise,sum(json_extract(j.value,'$.cgst')) cgst_paise,sum(json_extract(j.value,'$.sgst')) sgst_paise,sum(json_extract(j.value,'$.igst')) igst_paise FROM tax_sales t,json_each(t.snapshot,'$.lines') j WHERE t.business_id=? GROUP BY 1,2",
      )
      .all(s.businessId) as Record<string, unknown>[];
    result.Variants_Stock = app.db
      .prepare(
        "SELECT v.*,s.quantity,s.cost_paise FROM variants v JOIN stock_balances s ON s.business_id=v.business_id AND s.variant_id=v.id WHERE v.business_id=?",
      )
      .all(s.businessId) as Record<string, unknown>[];
    return result;
  })();
  for (const [name, rows] of Object.entries(sheets)) {
    const sheet = book.addWorksheet(name, {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    const keys = rows.length ? Object.keys(rows[0]) : ["status"];
    sheet.columns = keys.map((k) => ({
      header: k,
      key: k,
      width: Math.min(42, Math.max(16, k.length + 3)),
    }));
    rows.forEach((row) =>
      sheet.addRow(
        Object.fromEntries(
          keys.map((k) => [
            k,
            typeof row[k] === "number" ? row[k] : String(row[k] ?? ""),
          ]),
        ),
      ),
    );
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF183044" },
    };
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(1, rows.length + 1), column: keys.length },
    };
  }
  // Untrusted text is assigned as strings, never formula objects. Monetary headers explicitly say paise.
  const temp = `${path}.${randomUUID()}.tmp`;
  await book.xlsx.writeFile(temp);
  app.auth.assertGeneration(s.generation);
  await rename(temp, path);
  app.auth.audit(s, "workbook.exported", s.businessId);
}
export async function backupInstallation(
  app: Application,
  directory: string,
  owner: { username: string; password: string },
) {
  await app.auth.owner(owner);
  return snapshot(app, directory);
}
export async function snapshot(app: Application, directory: string) {
  const destination = join(
    directory,
    `lalita-backup-${new Date().toISOString().replaceAll(":", "-")}-${randomUUID().slice(0, 8)}`,
  );
  await mkdir(destination, { mode: 0o700 });
  const path = join(destination, "database.sqlite");
  await app.db.backup(path);
  await chmod(path, 0o600);
  const digest = createHash("sha256")
    .update(await readFile(path))
    .digest("hex");
  await writeFile(
    join(destination, "manifest.json"),
    JSON.stringify(
      {
        format: "lalita-full-installation",
        version: 1,
        schema: 3,
        createdAt: new Date().toISOString(),
        sha256: digest,
        encrypted: false,
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  return destination;
}
