import { it, expect } from "vitest";
import { labelsHtml, receiptHtml } from "../../src/main/services/documents";
import type { Invoice, Variant } from "../../src/shared/contracts";
it("escapes user content and sets physical receipt dimensions", () => {
  const invoice: Invoice = {
    id: "i",
    invoice_no: "26-27/000001",
    total_paise: 100,
    customer: "<script>alert(1)</script>",
    created_at: "2026-12-28T00:00:00Z",
    cashier: "test",
    seller: { name: "<img onerror=bad>", address: "", mobile: "", footer: "" },
    items: [],
    payments: [],
  };
  const html = receiptHtml(invoice, 58, 250);
  expect(html).toContain("size:58mm 250mm");
  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;img");
});
it("generates vector Code 128 pages with quiet-zone padding", () => {
  const v = {
    id: "1",
    name: "Test",
    article: "T",
    brand: "",
    sku: "L12345678901234567890",
    barcode: "L12345678901234567890",
    size_system: "UK/India",
    size_label: "6",
    color: "Black",
    price_paise: 100,
    quantity: 1,
    reorder_point: 0,
  } satisfies Variant;
  const html = labelsHtml([v], "Test shop", 50, 30, 2);
  expect(html.match(/<svg/g)).toHaveLength(2);
  expect(html).toContain("size:50mm 30mm");
  expect(html).toContain(v.barcode);
  expect(() => labelsHtml([v], "Test", 25, 15, 1)).toThrow("at least");
});
