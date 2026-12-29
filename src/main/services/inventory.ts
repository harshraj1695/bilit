import { randomUUID, randomInt } from "node:crypto";
import type { DB } from "../db/database";
import { Auth, AppError } from "../auth/auth";
import type { Input, Variant, Session } from "../../shared/contracts";
import { roundRatio } from "../../shared/money";
export class Inventory {
  constructor(
    private db: DB,
    private auth: Auth,
  ) {}
  search(input: Input<"search">): Variant[] {
    const s = this.auth.session(!!input.includeInactive);
    const rows = this.db
      .prepare(
        `SELECT v.id,v.active,v.category,v.mrp,v.ean,p.hsn,p.name,p.article,p.brand,v.sku,v.barcode,v.size_system,v.size_label,v.color,v.price_paise,v.reorder_point,b.quantity ${s.role === "admin" ? ",b.cost_paise" : ""} FROM variants v JOIN products p ON p.business_id=v.business_id AND p.id=v.product_id JOIN stock_balances b ON b.business_id=v.business_id AND b.variant_id=v.id WHERE v.business_id=? AND (v.active=1 OR ?=1) AND (instr(lower(p.name||' '||p.article||' '||p.brand||' '||v.sku||' '||v.barcode||' '||coalesce(v.ean,'')||' '||v.color||' '||v.size_label||' '||v.category),lower(?))>0) ORDER BY (v.barcode=? OR coalesce(v.ean,'')=?) DESC,p.name,v.size_label,v.rowid LIMIT 500 OFFSET ?`,
      )
      .all(
        s.businessId,
        Number(!!input.includeInactive),
        input.query,
        input.query,
        input.query,
        input.offset ?? 0,
      );
    return rows as Variant[];
  }
  edit(i: Input<"editVariant">) {
    const s = this.auth.session(true);
    return this.db.transaction(() => {
      if (i.mrp !== null && i.price > i.mrp)
        throw new AppError("PRICE", "Selling price exceeds MRP");
      if (
        !this.db
          .prepare(
            "UPDATE variants SET price_paise=?,mrp=?,category=?,ean=?,active=?,reorder_point=? WHERE business_id=? AND id=?",
          )
          .run(
            i.price,
            i.mrp,
            i.category,
            i.ean,
            Number(i.active),
            i.reorder,
            s.businessId,
            i.id,
          ).changes
      )
        throw new AppError("NOT_FOUND", "Variant not found");
      if (i.hsn !== undefined)
        this.db
          .prepare(
            "UPDATE products SET hsn=? WHERE business_id=? AND id=(SELECT product_id FROM variants WHERE business_id=? AND id=?)",
          )
          .run(i.hsn, s.businessId, s.businessId, i.id);
      this.auth.audit(s, "variant.edited", i.id);
      return { ok: true };
    })();
  }
  create(input: Input<"createProduct">) {
    const s = this.auth.session(true);
    const productId = randomUUID();
    this.db.transaction(() => {
      this.db
        .prepare("INSERT INTO products VALUES(?,?,?,?,?,?)")
        .run(
          productId,
          s.businessId,
          input.name,
          input.article,
          input.brand,
          input.hsn,
        );
      for (const size of input.sizes)
        for (const color of input.colors) {
          const id = randomUUID();
          // Code 128 can encode digit pairs compactly on narrow thermal stock.
          let code: string;
          do {
            code = "L" + String(randomInt(1_000_000_000_000)).padStart(12, "0");
          } while (
            this.db
              .prepare(
                "SELECT 1 FROM variants WHERE business_id=? AND barcode=?",
              )
              .get(s.businessId, code)
          );

          this.db
            .prepare(
              "INSERT INTO variants(id,business_id,product_id,sku,barcode,size_system,size_label,color,price_paise,reorder_point) VALUES(?,?,?,?,?,?,?,?,?,?)",
            )
            .run(
              id,
              s.businessId,
              productId,
              code,
              code,
              input.sizeSystem,
              size,
              color,
              input.pricePaise,
              input.reorderPoint,
            );
          this.db
            .prepare("INSERT INTO stock_balances VALUES(?,?,?,?)")
            .run(s.businessId, id, input.openingStock, input.costPaise);
          if (input.openingStock)
            this.movement(
              s,
              id,
              input.openingStock,
              "opening",
              productId,
              input.costPaise,
              "Opening stock",
            );
        }
      this.auth.audit(s, "catalog.created", productId);
    })();
    return { count: input.sizes.length * input.colors.length };
  }
  movement(
    s: Session,
    id: string,
    quantity: number,
    kind: string,
    source: string,
    cost: number,
    reason: string,
  ) {
    this.db
      .prepare("INSERT INTO stock_movements VALUES(?,?,?,?,?,?,?,?,?,?)")
      .run(
        randomUUID(),
        s.businessId,
        id,
        quantity,
        kind,
        source,
        cost,
        reason,
        s.userId,
        new Date().toISOString(),
      );
  }
  stock(input: Input<"stock">) {
    const s = this.auth.session(true);
    this.db.transaction(() => {
      const current = this.db
        .prepare(
          "SELECT quantity,cost_paise FROM stock_balances WHERE business_id=? AND variant_id=?",
        )
        .get(s.businessId, input.variantId) as
        { quantity: number; cost_paise: number } | undefined;
      if (!current) throw new AppError("NOT_FOUND", "Variant not found");
      if (input.expected !== undefined && current.quantity !== input.expected)
        throw new AppError("STOCK", "Stock changed. Refresh and recount.");
      if (input.kind === "receipt" && input.quantity < 0)
        throw new AppError("VALIDATION", "Stock receipts must be positive");
      const next = current.quantity + input.quantity;
      if (next < 0)
        throw new AppError("STOCK", "Adjustment would create negative stock");
      const cost =
        input.kind === "receipt"
          ? roundRatio(
              BigInt(current.quantity) * BigInt(current.cost_paise) +
                BigInt(input.quantity) * BigInt(input.costPaise),
              BigInt(next),
            )
          : current.cost_paise;
      this.db
        .prepare(
          "UPDATE stock_balances SET quantity=?,cost_paise=? WHERE business_id=? AND variant_id=?",
        )
        .run(next, cost, s.businessId, input.variantId);
      const source = randomUUID();
      if (input.supplier) {
        if (
          input.kind !== "receipt" ||
          !this.db
            .prepare(
              "SELECT id FROM contacts WHERE business_id=? AND id=? AND kind='supplier' AND active=1",
            )
            .get(s.businessId, input.supplier)
        )
          throw new AppError("SUPPLIER", "Choose an active supplier");
        this.db
          .prepare("INSERT INTO purchases VALUES(?,?,?,?)")
          .run(s.businessId, input.supplier, source, input.reason);
      }
      this.movement(
        s,
        input.variantId,
        input.quantity,
        input.kind,
        source,
        input.kind === "receipt" ? input.costPaise : cost,
        input.reason,
      );
      this.auth.audit(s, `stock.${input.kind}`, input.variantId);
    })();
    return { ok: true as const };
  }
}
