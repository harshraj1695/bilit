import { alignment } from "./hardware";
import { extra, destination, taxes, type ExtraOutputs } from "./operations";
import { z } from "zod";
const text = z.string().trim().min(1).max(160);
const id = z.uuid();
export const paise = z.number().int().min(0).max(1_000_000_000);
const quantity = z.number().int().min(1).max(100000);
const password = z.string().min(12).max(128);
const credentials = z
  .object({ username: text, password: z.string().min(1).max(128) })
  .strict();
const shop = z
  .object({
    code: z.string().regex(/^[A-Z0-9-]{2,20}$/),
    name: text,
    address: z.string().max(500),
    username: text,
    password,
  })
  .strict();
const cartLine = z
  .object({ variantId: id, quantity, discountPaise: paise })
  .strict();
const payment = z
  .object({
    method: z.enum(["cash", "upi", "card", "other"]),
    amountPaise: paise,
    reference: z.string().max(100).default(""),
  })
  .strict();
const product = z
  .object({
    name: text,
    article: text,
    brand: z.string().max(100),
    hsn: z.string().max(12),
    sizeSystem: z.enum(["UK/India", "EU", "US", "CM", "custom"]),
    sizes: z.array(text).min(1).max(30),
    colors: z.array(text).min(1).max(20),
    pricePaise: paise,
    costPaise: paise,
    openingStock: z.number().int().min(0).max(100000),
    reorderPoint: z.number().int().min(0).max(100000),
  })
  .strict();
export const schemas = {
  ...extra,
  report: z
    .object({ from: z.iso.date(), to: z.iso.date() })
    .strict()
    .refine((i) => i.from <= i.to),
  status: z.object({}).strict(),
  setup: z
    .object({ owner: z.object({ username: text, password }).strict(), shop })
    .strict(),
  login: credentials.extend({ businessCode: text }).strict(),
  logout: z.object({}).strict(),
  createShop: z.object({ owner: credentials, shop }).strict(),
  workbookSyncStatus: z.object({}).strict(),
  configureWorkbook: z.object({ disable: z.boolean() }).strict(),
  editVariant: z
    .object({
      id,
      price: paise,
      mrp: paise.nullable(),
      hsn: z
        .string()
        .regex(/^(?:\d{4}(?:\d{2}){0,2})?$/)
        .optional(),
      category: z.string().trim().max(80),
      ean: z
        .string()
        .regex(/^\d{13}$/)
        .refine(
          (code) =>
            [...code].reduce(
              (sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1),
              0,
            ) %
              10 ===
            0,
        )
        .nullable(),
      active: z.boolean(),
      reorder: z.number().int().min(0).max(100000),
    })
    .strict(),
  search: z
    .object({
      includeInactive: z.boolean().optional(),
      offset: z.number().int().nonnegative().optional(),
      query: z.string().max(100),
    })
    .strict(),
  createProduct: product,
  importRows: z.object({ rows: z.array(product).min(1).max(500) }).strict(),
  stock: z
    .object({
      supplier: z.uuid().optional(),
      variantId: id,
      quantity: z
        .number()
        .int()
        .min(-100000)
        .max(100000)
        .refine((n) => n !== 0),
      costPaise: paise,
      reason: text,
      expected: z.number().int().nonnegative().optional(),
      kind: z.enum(["receipt", "adjustment"]),
    })
    .strict(),
  quote: z
    .object({
      destination: destination.optional(),
      items: z.array(cartLine).min(1).max(200),
      orderDiscountPaise: paise,
    })
    .strict(),
  checkout: z
    .object({
      destination: destination.optional(),
      key: id,
      items: z.array(cartLine).min(1).max(200),
      orderDiscountPaise: paise,
      customer: z.string().max(200),
      payments: z.array(payment).min(1).max(8),
    })
    .strict(),
  invoices: z.object({}).strict(),
  invoice: z.object({ id }).strict(),
  returnSale: z
    .object({
      invoiceId: id,
      key: id,
      reason: text,
      items: z
        .array(
          z.object({ itemId: id, quantity, sellable: z.boolean() }).strict(),
        )
        .min(1)
        .max(200),
      method: z.enum(["cash", "upi", "card", "other"]),
    })
    .strict(),
  dashboard: z.object({}).strict(),
  staff: z.object({}).strict(),
  createUser: z
    .object({ username: text, password, role: z.enum(["admin", "biller"]) })
    .strict(),
  resetUser: z.object({ id, password }).strict(),
  deactivateUser: z.object({ id }).strict(),
  profile: z.object({}).strict(),
  saveProfile: z
    .object({
      name: text,
      address: z.string().max(500),
      mobile: z.string().max(30),
      footer: z.string().max(500),
      discountLimitBps: z.number().int().min(0).max(10000),
    })
    .strict(),
  hold: z
    .object({
      items: z.array(cartLine).min(1).max(200),
      orderDiscountPaise: paise,
    })
    .strict(),
  held: z.object({}).strict(),
  removeHeld: z.object({ id }).strict(),
  audit: z.object({}).strict(),
  printers: z.object({}).strict(),
  document: z
    .object({
      kind: z.enum(["receipt", "labels"]),
      invoiceId: id.optional(),
      variantIds: z.array(id).max(200).optional(),
      widthMm: z.number().min(25).max(216),
      heightMm: z.number().min(15).max(1000),
      copies: z.number().int().min(1).max(100),
      action: z.enum(["preview", "pdf", "print"]),
      theme: z.boolean().optional(),
      autoLength: z.boolean().optional(),
      margin: z.number().min(0).max(10).optional(),
      grid: z
        .object({
          gap: z.number().min(0).max(15),
          margin: z.number().min(0).max(25),
          start: z.number().int().min(1).max(100),
          outline: z.boolean(),
        })
        .strict()
        .optional(),
      testAlignment: alignment.optional(),
      quick: z.boolean().optional(),
      printer: z.string().max(200).optional(),
    })
    .strict(),
  exportWorkbook: z.object({ includePersonalData: z.boolean() }).strict(),
  backup: z.object({ owner: credentials }).strict(),
  restore: z
    .object({
      owner: credentials,
      confirmation: z.literal("RESTORE ALL SHOPS"),
    })
    .strict(),
};
export type Operation = keyof typeof schemas;
export type Input<K extends Operation> = z.infer<(typeof schemas)[K]>;
export type Session = {
  userId: string;
  businessId: string;
  role: "admin" | "biller";
  username: string;
  businessName: string;
  generation: string;
};
export type Variant = {
  hsn?: string;
  ean?: string | null;
  mrp?: number | null;
  category?: string;
  active?: number;
  id: string;
  name: string;
  article: string;
  brand: string;
  sku: string;
  barcode: string;
  size_system: string;
  size_label: string;
  color: string;
  price_paise: number;
  quantity: number;
  reorder_point: number;
  cost_paise?: number;
};
export type QuoteLine = {
  variantId: string;
  quantity: number;
  unitPaise: number;
  discountPaise: number;
  totalPaise: number;
};
export type Quote = {
  tax?: z.infer<typeof taxes>;
  lines: QuoteLine[];
  grossPaise: number;
  discountPaise: number;
  totalPaise: number;
};
export type InvoiceSummary = {
  id: string;
  invoice_no: string;
  total_paise: number;
  customer: string;
  created_at: string;
  cashier: string;
};
export type InvoiceItem = {
  id: string;
  variant_id: string;
  name: string;
  sku: string;
  size_label: string;
  color: string;
  quantity: number;
  unit_paise: number;
  discount_paise: number;
  total_paise: number;
  returned: number;
};
export type Invoice = InvoiceSummary & {
  tax?: z.infer<typeof taxes>;
  seller: { name: string; address: string; mobile: string; footer: string };
  items: InvoiceItem[];
  payments: { method: string; amount_paise: number; reference: string }[];
};
export type Profile = {
  name: string;
  address: string;
  mobile: string;
  footer: string;
  discountLimitBps: number;
};
export type Outputs = ExtraOutputs & {
  report: {
    sales: number;
    refunds: number;
    margin: number;
    stock: number;
    payments: { method: string; amount: number }[];
  };
  status: { initialized: boolean };
  setup: { ok: true };
  login: Session;
  logout: { ok: true };
  createShop: { ok: true };
  workbookSyncStatus: { state: string; path: string };
  configureWorkbook: { state: string; path: string };
  editVariant: { ok: true };
  search: Variant[];
  importRows: { count: number };
  createProduct: { count: number };
  stock: { ok: true };
  quote: Quote;
  checkout: Invoice;
  invoices: InvoiceSummary[];
  invoice: Invoice;
  returnSale: { creditNote: string; amountPaise: number };
  dashboard: {
    salesPaise: number;
    invoices: number;
    lowStock: number;
    stockPairs: number;
    returnsPaise: number;
  };
  staff: { id: string; username: string; role: string; active: number }[];
  createUser: { ok: true };
  resetUser: { ok: true };
  deactivateUser: { ok: true };
  profile: Profile;
  saveProfile: { ok: true };
  hold: { ok: true };
  held: { id: string; snapshot: Input<"hold">; created_at: string }[];
  removeHeld: { ok: true };
  audit: {
    event: string;
    entity_id: string;
    created_at: string;
    actor_id: string;
  }[];
  printers: { name: string; displayName: string; status: string }[];
  document: { status: string; html?: string };
  exportWorkbook: { status: string };
  backup: { status: string };
  restore: { status: string };
};
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };
export type Api = {
  [K in Operation]: (input: Input<K>) => Promise<Result<Outputs[K]>>;
};
