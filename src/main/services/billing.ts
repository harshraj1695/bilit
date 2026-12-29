import { randomUUID } from "node:crypto";
import type { DB } from "../db/database";
import { Auth, AppError, deny } from "../auth/auth";
import { applyTax } from "./shop";
import { Inventory } from "./inventory";
import type {
  Input,
  Quote,
  Invoice,
  InvoiceItem,
  InvoiceSummary,
  Profile,
  Session,
} from "../../shared/contracts";
import { allocate, fiscalYear, roundRatio } from "../../shared/money";
type Row = {
  id: string;
  name: string;
  sku: string;
  size_label: string;
  color: string;
  price_paise: number;
  quantity: number;
  cost_paise: number;
};
export class Billing {
  constructor(
    private db: DB,
    private auth: Auth,
    private inventory: Inventory,
  ) {}
  private variant(s: Session, id: string, historical = false): Row {
    const row = this.db
      .prepare(
        "SELECT v.*,p.name,b.quantity,b.cost_paise FROM variants v JOIN products p ON p.business_id=v.business_id AND p.id=v.product_id JOIN stock_balances b ON b.business_id=v.business_id AND b.variant_id=v.id WHERE v.business_id=? AND v.id=? AND (v.active=1 OR ?=1)",
      )
      .get(s.businessId, id, Number(historical)) as Row | undefined;
    if (!row) throw new AppError("NOT_FOUND", "Variant not found");
    return row;
  }
  profile(): Profile {
    const s = this.auth.session();
    return this.db
      .prepare(
        "SELECT name,address,mobile,footer,discount_limit_bps discountLimitBps FROM businesses WHERE id=?",
      )
      .get(s.businessId) as Profile;
  }
  quote(input: Input<"quote">): Quote {
    const s = this.auth.session();
    if (
      new Set(input.items.map((i) => i.variantId)).size !== input.items.length
    )
      throw new AppError("VALIDATION", "Duplicate cart variants");
    const lines = input.items.map((i) => {
      const v = this.variant(s, i.variantId);
      if (i.quantity > v.quantity)
        throw new AppError(
          "STOCK",
          `Insufficient stock for ${v.name}, ${v.size_label}, ${v.color}`,
        );
      const gross = v.price_paise * i.quantity;
      if (!Number.isSafeInteger(gross) || gross > 1_000_000_000)
        throw new AppError("VALIDATION", "Line amount exceeds limit");
      if (i.discountPaise > gross)
        throw new AppError("VALIDATION", "Discount exceeds line amount");
      return {
        variantId: i.variantId,
        quantity: i.quantity,
        unitPaise: v.price_paise,
        discountPaise: i.discountPaise,
        totalPaise: gross - i.discountPaise,
      };
    });
    const grossPaise = lines.reduce((s, l) => s + l.unitPaise * l.quantity, 0),
      net = lines.reduce((s, l) => s + l.totalPaise, 0);
    if (grossPaise > 1_000_000_000)
      throw new AppError("VALIDATION", "Invoice exceeds amount limit");
    if (input.orderDiscountPaise > net)
      throw new AppError("VALIDATION", "Order discount exceeds value");
    const allocated = allocate(
      input.orderDiscountPaise,
      lines.map((l) => l.totalPaise),
    );
    lines.forEach((l, i) => {
      l.discountPaise += allocated[i];
      l.totalPaise -= allocated[i];
    });
    const discountPaise = grossPaise - net + input.orderDiscountPaise;
    if (
      s.role === "biller" &&
      (BigInt(discountPaise) * 10000n >
        BigInt(grossPaise) * BigInt(this.profile().discountLimitBps) ||
        lines.some(
          (l) =>
            BigInt(l.discountPaise) * 10000n >
            BigInt(l.unitPaise * l.quantity) *
              BigInt(this.profile().discountLimitBps),
        ))
    )
      deny("Discount exceeds biller limit; an admin must complete this sale");
    const tax = applyTax(this.db, s.businessId, lines, input.destination);
    return {
      tax,
      lines,
      grossPaise,
      discountPaise,
      totalPaise: lines.reduce((sum, l) => sum + l.totalPaise, 0),
    };
  }
  private number(s: Session, series: string): string {
    const fy = fiscalYear(new Date());
    this.db
      .prepare(
        "INSERT INTO invoice_sequences VALUES(?,?,?,1) ON CONFLICT DO NOTHING",
      )
      .run(s.businessId, fy, series);
    const row = this.db
      .prepare(
        "SELECT next_number FROM invoice_sequences WHERE business_id=? AND fy=? AND series=?",
      )
      .get(s.businessId, fy, series) as { next_number: number };
    if (row.next_number > 999999)
      throw new AppError("SEQUENCE", "Invoice sequence exhausted");
    this.db
      .prepare(
        "UPDATE invoice_sequences SET next_number=next_number+1 WHERE business_id=? AND fy=? AND series=?",
      )
      .run(s.businessId, fy, series);
    return `${series}${fy}/${String(row.next_number).padStart(6, "0")}`;
  }
  checkout(input: Input<"checkout">): Invoice {
    const s = this.auth.session();
    return this.db.transaction(() => {
      const prior = this.db
        .prepare(
          "SELECT id,cashier_id,request_json FROM invoices WHERE business_id=? AND request_key=?",
        )
        .get(s.businessId, input.key) as
        { id: string; cashier_id: string; request_json: string } | undefined;
      if (prior) {
        if (
          prior.cashier_id !== s.userId ||
          prior.request_json !== JSON.stringify(input)
        )
          throw new AppError(
            "CONFLICT",
            "Checkout key already used for a different request",
          );
        return this.invoice({ id: prior.id });
      }
      const quote = this.quote(input);
      if (
        input.payments.reduce((s, p) => s + p.amountPaise, 0) !==
        quote.totalPaise
      )
        throw new AppError("PAYMENT", "Payments must equal the invoice total");
      const id = randomUUID();
      const number = this.number(s, "");
      this.db
        .prepare("INSERT INTO invoices VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
        .run(
          id,
          s.businessId,
          number,
          fiscalYear(new Date()),
          input.key,
          JSON.stringify(input),
          s.userId,
          s.username,
          JSON.stringify(this.profile()),
          input.customer,
          quote.totalPaise,
          new Date().toISOString(),
        );
      if (quote.tax) {
        if (
          !input.destination ||
          !this.profile().address.trim() ||
          ((input.destination.gstin ||
            input.destination.state !== quote.tax.seller.slice(0, 2)) &&
            (!input.customer.trim() || !input.destination.address))
        )
          throw new AppError(
            "GST",
            "Confirm place of supply and seller address. Enter customer name and address for interstate or registered sales.",
          );
        this.db
          .prepare("INSERT INTO tax_sales VALUES(?,?,?)")
          .run(s.businessId, id, JSON.stringify(quote.tax));
      }
      for (const line of quote.lines) {
        const v = this.variant(s, line.variantId);
        this.db
          .prepare(
            "INSERT INTO invoice_items VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
          )
          .run(
            randomUUID(),
            s.businessId,
            id,
            v.id,
            v.name,
            v.sku,
            v.size_label,
            v.color,
            line.quantity,
            line.unitPaise,
            v.cost_paise,
            line.discountPaise,
            line.totalPaise,
          );
        const result = this.db
          .prepare(
            "UPDATE stock_balances SET quantity=quantity-? WHERE business_id=? AND variant_id=? AND quantity>=?",
          )
          .run(line.quantity, s.businessId, v.id, line.quantity);
        if (!result.changes)
          throw new AppError("STOCK", "Stock changed; review cart");
        this.inventory.movement(
          s,
          v.id,
          -line.quantity,
          "sale",
          id,
          v.cost_paise,
          "Sale",
        );
      }
      for (const p of input.payments)
        this.db
          .prepare("INSERT INTO payments VALUES(?,?,?,?,?,?)")
          .run(
            randomUUID(),
            s.businessId,
            id,
            p.method,
            p.amountPaise,
            p.reference,
          );
      this.auth.audit(s, "invoice.finalized", id);
      return this.invoice({ id });
    })();
  }
  invoices(): InvoiceSummary[] {
    const s = this.auth.session();
    return this.db
      .prepare(
        `SELECT id,invoice_no,total_paise,customer,created_at,cashier FROM invoices WHERE business_id=? ${s.role === "biller" ? "AND cashier_id=?" : ""} ORDER BY created_at DESC LIMIT 200`,
      )
      .all(
        ...(s.role === "biller" ? [s.businessId, s.userId] : [s.businessId]),
      ) as InvoiceSummary[];
  }
  invoice(input: Input<"invoice">): Invoice {
    const s = this.auth.session();
    const row = this.db
      .prepare("SELECT * FROM invoices WHERE business_id=? AND id=?")
      .get(s.businessId, input.id) as
      | (InvoiceSummary & { cashier_id: string; seller_json: string })
      | undefined;
    if (!row || (s.role === "biller" && row.cashier_id !== s.userId))
      throw new AppError("NOT_FOUND", "Invoice not found");
    const items = this.db
      .prepare(
        "SELECT i.id,i.variant_id,i.name,i.sku,i.size_label,i.color,i.quantity,i.unit_paise,i.discount_paise,i.total_paise,COALESCE((SELECT SUM(r.quantity) FROM return_items r WHERE r.business_id=i.business_id AND r.item_id=i.id),0) returned FROM invoice_items i WHERE i.business_id=? AND i.invoice_id=?",
      )
      .all(s.businessId, row.id) as InvoiceItem[];
    const payments = this.db
      .prepare(
        "SELECT method,amount_paise,reference FROM payments WHERE business_id=? AND invoice_id=?",
      )
      .all(s.businessId, row.id) as Invoice["payments"];
    return {
      id: row.id,
      invoice_no: row.invoice_no,
      total_paise: row.total_paise,
      customer: row.customer,
      created_at: row.created_at,
      cashier: row.cashier,
      tax:
        JSON.parse(
          (
            this.db
              .prepare(
                "SELECT snapshot FROM tax_sales WHERE business_id=? AND invoice_id=?",
              )
              .get(s.businessId, row.id) as { snapshot: string } | undefined
          )?.snapshot ?? "null",
        ) ?? undefined,
      seller: JSON.parse(row.seller_json) as Profile,
      items,
      payments,
    };
  }
  returnSale(input: Input<"returnSale">) {
    const s = this.auth.session(true);
    return this.db.transaction(() => {
      const prior = this.db
        .prepare(
          "SELECT credit_note,amount_paise,request_json FROM returns WHERE business_id=? AND request_key=?",
        )
        .get(s.businessId, input.key) as
        | { credit_note: string; amount_paise: number; request_json: string }
        | undefined;
      if (prior) {
        if (prior.request_json !== JSON.stringify(input))
          throw new AppError("CONFLICT", "Return key already used");
        return {
          creditNote: prior.credit_note,
          amountPaise: prior.amount_paise,
        };
      }
      const invoice = this.invoice({ id: input.invoiceId });
      if (new Set(input.items.map((i) => i.itemId)).size !== input.items.length)
        throw new AppError("VALIDATION", "Duplicate return items");
      const rows = input.items.map((i) => {
        const item = invoice.items.find((r) => r.id === i.itemId);
        if (!item || i.quantity > item.quantity - item.returned)
          throw new AppError(
            "RETURN",
            "Quantity exceeds remaining returnable quantity",
          );
        const amount =
          roundRatio(
            BigInt(item.total_paise) * BigInt(item.returned + i.quantity),
            BigInt(item.quantity),
          ) -
          roundRatio(
            BigInt(item.total_paise) * BigInt(item.returned),
            BigInt(item.quantity),
          );
        return { ...i, item, amount };
      });
      const amountPaise = rows.reduce((s, r) => s + r.amount, 0),
        id = randomUUID(),
        creditNote = this.number(s, "CN");
      this.db
        .prepare("INSERT INTO returns VALUES(?,?,?,?,?,?,?,?,?,?,?)")
        .run(
          id,
          s.businessId,
          input.invoiceId,
          input.key,
          JSON.stringify(input),
          creditNote,
          amountPaise,
          input.method,
          input.reason,
          s.userId,
          new Date().toISOString(),
        );
      for (const r of rows) {
        this.db
          .prepare("INSERT INTO return_items VALUES(?,?,?,?,?,?,?)")
          .run(
            randomUUID(),
            s.businessId,
            id,
            r.itemId,
            r.quantity,
            r.amount,
            Number(r.sellable),
          );
        if (r.sellable) {
          const cost = (
            this.db
              .prepare(
                "SELECT cost_paise FROM invoice_items WHERE business_id=? AND id=?",
              )
              .get(s.businessId, r.itemId) as { cost_paise: number }
          ).cost_paise;
          const current = this.variant(s, r.item.variant_id, true);
          const average = roundRatio(
            BigInt(current.quantity) * BigInt(current.cost_paise) +
              BigInt(r.quantity) * BigInt(cost),
            BigInt(current.quantity + r.quantity),
          );
          this.db
            .prepare(
              "UPDATE stock_balances SET quantity=quantity+?,cost_paise=? WHERE business_id=? AND variant_id=?",
            )
            .run(r.quantity, average, s.businessId, r.item.variant_id);
          this.inventory.movement(
            s,
            r.item.variant_id,
            r.quantity,
            "return",
            id,
            cost,
            input.reason,
          );
        }
      }
      this.auth.audit(s, "invoice.returned", id);
      return { creditNote, amountPaise };
    })();
  }
}
