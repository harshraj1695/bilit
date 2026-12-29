import type { DB } from "../db/database";
import type { Input, Outputs } from "../../shared/contracts";
export function report(
  db: DB,
  business: string,
  { from, to }: Input<"report">,
): Outputs["report"] {
  const args = [business, from, to];
  const filter =
    "h.business_id=? AND date(h.created_at,'+330 minutes') BETWEEN ? AND ?";
  const sales = db
    .prepare(
      "SELECT coalesce(sum(l.total_paise),0) sales,coalesce(sum(l.cost_paise*l.quantity),0) cost FROM invoice_items l JOIN invoices h ON h.business_id=l.business_id AND h.id=l.invoice_id WHERE " +
        filter,
    )
    .get(...args) as { sales: number; cost: number };
  const refunds = db
    .prepare(
      "SELECT coalesce(sum(r.amount_paise),0) refunds,coalesce(sum(r.sellable*l.cost_paise*r.quantity),0) recovered FROM return_items r JOIN returns h ON h.id=r.return_id AND h.business_id=r.business_id JOIN invoice_items l ON l.business_id=r.business_id AND l.id=r.item_id WHERE " +
        filter,
    )
    .get(...args) as { refunds: number; recovered: number };
  const payments = db
    .prepare(
      "SELECT method,sum(amount) amount FROM (SELECT p.method,p.amount_paise amount FROM payments p JOIN invoices h ON h.business_id=p.business_id AND h.id=p.invoice_id WHERE " +
        filter +
        " UNION ALL SELECT h.method,-h.amount_paise FROM returns h WHERE " +
        filter +
        ") GROUP BY method ORDER BY method",
    )
    .all(...args, ...args) as Outputs["report"]["payments"];
  const { stock } = db
    .prepare(
      "SELECT coalesce(sum(quantity*cost_paise),0) stock FROM stock_balances WHERE business_id=?",
    )
    .get(business) as { stock: number };
  return {
    sales: sales.sales,
    refunds: refunds.refunds,
    margin: sales.sales - refunds.refunds - sales.cost + refunds.recovered,
    stock,
    payments,
  };
}
