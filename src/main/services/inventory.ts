import { randomUUID } from "node:crypto";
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
    const s = this.auth.session();
    const rows = this.db
      .prepare(
        `SELECT v.id,p.name,p.article,p.brand,v.sku,v.barcode,v.size_system,v.size_label,v.color,v.price_paise,v.reorder_point,b.quantity ${s.role === "admin" ? ",b.cost_paise" : ""} FROM variants v JOIN products p ON p.business_id=v.business_id AND p.id=v.product_id JOIN stock_balances b ON b.business_id=v.business_id AND b.variant_id=v.id WHERE v.business_id=? AND v.active=1 AND (instr(lower(p.name||' '||p.article||' '||p.brand||' '||v.sku||' '||v.barcode),lower(?))>0) ORDER BY (v.barcode=?) DESC,p.name,v.size_label LIMIT 500`,
      )
      .all(s.businessId, input.query, input.query);
    return rows as Variant[];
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
          const code = `L${id.replaceAll("-", "").slice(0, 20).toUpperCase()}`;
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
      this.movement(
        s,
        input.variantId,
        input.quantity,
        input.kind,
        randomUUID(),
        input.kind === "receipt" ? input.costPaise : cost,
        input.reason,
      );
      this.auth.audit(s, `stock.${input.kind}`, input.variantId);
    })();
    return { ok: true as const };
  }
}
