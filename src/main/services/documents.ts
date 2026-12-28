import bwipjs from "bwip-js/node";
import type { Invoice, Variant } from "../../shared/contracts";
import { money } from "../../shared/money";
export const escapeHtml = (value: unknown) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const shell = (body: string, width: number, height: number, extra = "") =>
  `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><style>@page{size:${width}mm ${height}mm;margin:3mm}*{box-sizing:border-box}body{font:10px system-ui,sans-serif;color:#111;margin:0}h1{font-size:17px;margin:0 0 5px}h2{font-size:13px}p{white-space:pre-wrap;margin:4px 0}table{border-collapse:collapse;width:100%}thead{display:table-header-group}td,th{padding:5px 2px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top;overflow-wrap:anywhere}tr{break-inside:avoid}.right{text-align:right}.total{font-size:16px;font-weight:bold;margin:12px 0}.muted{color:#444}${extra}</style></head><body>${body}</body></html>`;
export function receiptHtml(invoice: Invoice, width: number, height: number) {
  const e = escapeHtml;
  return shell(
    `<h1>${e(invoice.seller.name)}</h1><p>${e(invoice.seller.address)}</p><p>${e(invoice.seller.mobile)}</p><h2>Sales receipt · ${e(invoice.invoice_no)}</h2><p>${e(new Date(invoice.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }))}</p><p>Cashier: ${e(invoice.cashier)}</p>${invoice.customer ? `<p>Customer: ${e(invoice.customer)}</p>` : ""}<table><thead><tr><th>Item</th><th>Qty</th><th class="right">Amount</th></tr></thead><tbody>${invoice.items.map((i) => `<tr><td>${e(i.name)}<br><span class="muted">${e(i.size_label)} / ${e(i.color)}</span><br>${e(money(i.unit_paise))}${i.discount_paise ? `<br>Discount ${e(money(i.discount_paise))}` : ""}</td><td>${i.quantity}</td><td class="right">${e(money(i.total_paise))}</td></tr>`).join("")}</tbody></table><p class="total">Total ${e(money(invoice.total_paise))}</p>${invoice.payments.map((p) => `<p>${e(p.method.toUpperCase())}: ${e(money(p.amount_paise))}</p>`).join("")}<p>${e(invoice.seller.footer)}</p><p class="muted">Non-GST sales receipt</p>`,
    width,
    height,
  );
}
export function labelsHtml(
  variants: Variant[],
  shopName: string,
  width: number,
  height: number,
  copies: number,
) {
  const e = escapeHtml;
  if (width < 40 || height < 25)
    throw new Error("This layout requires at least 40 × 25 mm");
  const labels = variants
    .flatMap((v) =>
      Array.from({ length: copies }, () => {
        const svg = bwipjs.toSVG({
          bcid: "code128",
          text: v.barcode,
          height: 8,
          includetext: false,
          paddingwidth: 10,
        });
        return `<section><strong>${e(shopName)}</strong><div>${e(v.name)}</div><div>${e(v.size_label)} · ${e(v.color)} · ${e(money(v.price_paise))}</div>${svg}<div class="code">${e(v.barcode)}</div></section>`;
      }),
    )
    .join("");
  return shell(
    labels,
    width,
    height,
    `@page{margin:0}section{width:${width}mm;height:${height}mm;padding:2mm;text-align:center;overflow:hidden;break-after:page;font-size:8px}section:last-child{break-after:auto}section svg{width:100%;height:10mm;display:block}.code{font-size:7px}`,
  );
}
