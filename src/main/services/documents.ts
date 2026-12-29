import { emblem, prayers } from "./receipt-art";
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
export function receiptHtml(
  invoice: Invoice,
  width: number,
  height: number,
  options: { theme?: boolean; margin?: number; reprint?: boolean } = {},
) {
  const e = escapeHtml,
    theme = options.theme !== false,
    margin = options.margin ?? 3;
  const discount = invoice.items.reduce((sum, i) => sum + i.discount_paise, 0);
  const pair = (title: string, value: string) =>
    `<div class="pair"><span>${title}</span><strong>${e(value)}</strong></div>`;
  return shell(
    `<main><header>${theme ? emblem : ""}<h1>${e(invoice.seller.name)}</h1><p>${e(invoice.seller.address)}</p><p>${e(invoice.seller.mobile)}</p><h2>${invoice.tax ? "Tax invoice" : "Non-GST sales receipt"}${options.reprint ? " · REPRINT" : ""}</h2></header>
${pair("Bill", invoice.invoice_no)}
<p>${e(new Date(invoice.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }))}</p>
<p>Cashier: ${e(invoice.cashier)}</p>${invoice.customer ? `<p>Customer: ${e(invoice.customer)}</p>` : ""}
${invoice.tax ? `<p>GSTIN ${e(invoice.tax.seller)} · Supply state ${e(invoice.tax.destination.state)}</p><p>${e(invoice.tax.destination.address)} ${e(invoice.tax.destination.gstin)}</p><p>Reverse charge: No</p>` : ""}
<table><thead><tr><th>Item</th><th>Qty</th><th class="right">Amount</th></tr></thead><tbody>${invoice.items
      .map(
        (i) =>
          `<tr><td><b>${e(i.name)}</b><br>Size ${e(i.size_label)} · ${e(i.color)}<br>@ ${e(money(i.unit_paise))}${
            invoice.tax?.lines
              .filter((t) => t.id === i.variant_id)
              .map(
                (t) =>
                  `<br>HSN ${e(t.hsn)} · GST ${t.bps / 100}%<br>Taxable ${money(t.taxable)}<br>${t.igst ? "IGST " + money(t.igst) : "CGST " + money(t.cgst) + " SGST " + money(t.sgst)}`,
              )
              .join("") ?? ""
          }${i.discount_paise ? `<br>Less ${e(money(i.discount_paise))}` : ""}</td><td>${i.quantity}</td><td class="right">${e(money(i.total_paise))}</td></tr>`,
      )
      .join("")}</tbody></table>
<section>${discount ? pair("You saved", money(discount)) : ""}<div class="sum">${pair("Total", money(invoice.total_paise))}</div>${invoice.payments.map((p) => pair(e(p.method.toUpperCase()), money(p.amount_paise))).join("")}</section>
<footer>${theme ? `<p class="policy"><b>Exchange only within 3 days of purchase. No refunds.</b></p><div class="blessing">${prayers}Radhe Radhe${prayers}</div>` : `<p>${e(invoice.seller.footer)}</p>`}</footer></main>`,
    width,
    height,
    `
@page{margin:${margin}mm}
main{overflow-wrap:anywhere;font-size:${width < 58 ? 10 : width < 120 ? 11 : 14}px;line-height:1.35}
header,footer{text-align:center;break-inside:avoid}
h1{font:700 1.65em Georgia,serif;margin:2px 0}
h2{border-block:1px dashed;padding:5px 0;font-size:1em;letter-spacing:.04em}
table{margin:8px 0}th{border-block:1px solid}td{border-color:#aaa}
section{break-inside:avoid}
.pair,.blessing{display:flex;align-items:center;justify-content:space-between;gap:4px;margin:4px 0}
.sum{font-size:1.32em;border-block:2px solid;font-weight:bold}
footer{border-top:1px dashed;margin-top:10px;padding-top:5px}
.blessing{justify-content:center;font:bold 1.35em Georgia,serif;gap:7px;margin-top:9px}
@media screen{body{background:#e6e9ed;padding:10px 0}main{background:white;width:${width}mm;padding:${margin}mm;margin:auto;box-shadow:0 2px 8px #0002}}
`,
  );
}
export function labelsHtml(
  variants: Variant[],
  shopName: string,
  width: number,
  height: number,
  copies: number,
  grid?: { gap: number; margin: number; start: number; outline: boolean },
) {
  const e = escapeHtml;
  if (width < 40 || height < 25)
    throw new Error("This layout requires at least 40 × 25 mm");
  const labels = variants.flatMap((v) =>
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
  );
  if (grid) {
    const { gap, margin, start, outline } = grid;
    const cols = Math.floor((210 - 2 * margin + gap) / (width + gap)),
      rows = Math.floor((297 - 2 * margin + gap) / (height + gap)),
      capacity = cols * rows;
    if (capacity < 1 || start < 1 || start > capacity)
      throw new Error("Invalid sheet position");
    const cells = [...Array<string>(start - 1).fill("<div></div>"), ...labels];
    let pages = "";
    while (cells.length)
      pages += "<article>" + cells.splice(0, capacity).join("") + "</article>";
    return shell(
      pages,
      210,
      297,
      `@page{margin:0}article{display:grid;grid-template-columns:repeat(${cols},${width}mm);grid-auto-rows:${height}mm;gap:${gap}mm;padding:${margin}mm;break-after:page}article:last-child{break-after:auto}section{padding:2mm;text-align:center;overflow:hidden;font-size:8px;outline:${outline ? "1px dotted #aaa" : "none"}}section svg{width:100%;height:9mm;display:block}section strong,section div{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:2.8mm}.code{font-size:7px}@media screen{article{background:white;width:210mm;min-height:297mm;margin:8px auto}body{background:#ddd}}`,
    );
  }
  return shell(
    labels.join(""),
    width,
    height,
    `@page{margin:0}section{width:${width}mm;height:${height}mm;padding:2mm;text-align:center;overflow:hidden;break-after:page;font-size:8px}section:last-child{break-after:auto}section svg{width:100%;height:9mm;display:block}section strong,section div{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:2.8mm}.code{font-size:7px}`,
  );
}
