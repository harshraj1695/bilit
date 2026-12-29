import { responses, taxes } from "./operations";
import { z } from "zod";
import type { Operation, Outputs } from "./contracts";
const str = z.string(),
  num = z.number().int(),
  ok = z.object({ ok: z.literal(true) }).strict();
const profile = z
  .object({
    name: str,
    address: str,
    mobile: str,
    footer: str,
    discountLimitBps: num,
  })
  .strict();
const variant = z
  .object({
    id: str,
    name: str,
    article: str,
    brand: str,
    ean: str.nullable().optional(),
    mrp: num.nullable().optional(),
    hsn: str.optional(),
    category: str.optional(),
    active: num.optional(),
    sku: str,
    barcode: str,
    size_system: str,
    size_label: str,
    color: str,
    price_paise: num,
    quantity: num,
    reorder_point: num,
    cost_paise: num.optional(),
  })
  .strict();
const summary = z
  .object({
    id: str,
    invoice_no: str,
    total_paise: num,
    customer: str,
    created_at: str,
    cashier: str,
  })
  .strict();
const invoice = summary
  .extend({
    seller: profile,
    tax: taxes.optional(),
    items: z.array(
      z
        .object({
          id: str,
          variant_id: str,
          name: str,
          sku: str,
          size_label: str,
          color: str,
          quantity: num,
          unit_paise: num,
          discount_paise: num,
          total_paise: num,
          returned: num,
        })
        .strict(),
    ),
    payments: z.array(
      z.object({ method: str, amount_paise: num, reference: str }).strict(),
    ),
  })
  .strict();
const status = z.object({ status: str }).strict();
export const outputSchemas: Record<Operation, z.ZodType> = {
  ...responses,
  status: z.object({ initialized: z.boolean() }).strict(),
  setup: ok,
  login: z
    .object({
      userId: str,
      businessId: str,
      role: z.enum(["admin", "biller"]),
      username: str,
      businessName: str,
      generation: str,
    })
    .strict(),
  logout: ok,
  createShop: ok,
  workbookSyncStatus: z.object({ state: str, path: str }).strict(),
  configureWorkbook: z.object({ state: str, path: str }).strict(),
  editVariant: ok,
  search: z.array(variant),
  importRows: z.object({ count: num }).strict(),
  createProduct: z.object({ count: num }).strict(),
  stock: ok,
  quote: z
    .object({
      tax: taxes.optional(),
      lines: z.array(
        z
          .object({
            variantId: str,
            quantity: num,
            unitPaise: num,
            discountPaise: num,
            totalPaise: num,
          })
          .strict(),
      ),
      grossPaise: num,
      discountPaise: num,
      totalPaise: num,
    })
    .strict(),
  checkout: invoice,
  invoices: z.array(summary),
  invoice,
  returnSale: z.object({ creditNote: str, amountPaise: num }).strict(),
  report: z
    .object({
      sales: num,
      refunds: num,
      margin: num,
      stock: num,
      payments: z.array(z.object({ method: str, amount: num }).strict()),
    })
    .strict(),
  dashboard: z
    .object({
      salesPaise: num,
      invoices: num,
      lowStock: num,
      stockPairs: num,
      returnsPaise: num,
    })
    .strict(),
  staff: z.array(
    z.object({ id: str, username: str, role: str, active: num }).strict(),
  ),
  createUser: ok,
  resetUser: ok,
  deactivateUser: ok,
  profile,
  saveProfile: ok,
  hold: ok,
  held: z.array(
    z
      .object({
        id: str,
        snapshot: z
          .object({
            items: z.array(
              z
                .object({ variantId: str, quantity: num, discountPaise: num })
                .strict(),
            ),
            orderDiscountPaise: num,
          })
          .strict(),
        created_at: str,
      })
      .strict(),
  ),
  removeHeld: ok,
  audit: z.array(
    z
      .object({ event: str, entity_id: str, created_at: str, actor_id: str })
      .strict(),
  ),
  printers: z.array(
    z.object({ name: str, displayName: str, status: str }).strict(),
  ),
  document: status.extend({ html: str.optional() }).strict(),
  exportWorkbook: status,
  backup: status,
  restore: status,
};
export function validateOutput<K extends Operation>(
  operation: K,
  output: unknown,
): Outputs[K] {
  return outputSchemas[operation].parse(output) as Outputs[K];
}
