import { alignment, device } from "./hardware";
import { z } from "zod";
const gstin = z
  .string()
  .regex(/^(0[1-9]|[12]\d|3[0-8]|9[79])[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[A-Z0-9]$/);
const kind = z.enum(["customer", "supplier"]);
const contact = z
  .object({
    id: z.uuid().optional(),
    kind,
    name: z.string().trim().min(1).max(100),
    mobile: z.string().trim().max(20),
    address: z.string().trim().max(300),
    gstin: gstin.or(z.literal("")),
    active: z.boolean(),
  })
  .strict();
const owner = z
  .object({
    username: z.string().trim().min(1).max(160),
    password: z.string().min(1).max(128),
  })
  .strict();
const rate = z
  .object({
    hsn: z.string().regex(/^\d{4}(\d{2}){0,2}$/),
    effective: z.iso.date(),
    bps: z.number().int().min(0).max(10000),
  })
  .strict();
const taxConfig = z
  .object({ gstin: gstin.or(z.literal("")), inclusive: z.boolean() })
  .strict();
const profile = z
  .object({
    kind: z.enum(["labels", "receipt"]),
    printer: z.string().max(200),
    width: z.number().min(25).max(216),
    height: z.number().min(15).max(1000),
    margin: z.number().min(0).max(10),
    auto: z.boolean(),
    theme: z.boolean(),
  })
  .strict();
export const extra = {
  getAlignment: device,
  saveAlignment: device.extend({ alignment }).strict(),
  contacts: z.object({ kind, query: z.string().max(100) }).strict(),
  saveContact: contact,
  taxConfig: z.object({}).strict(),
  saveTax: taxConfig,
  addRate: rate,
  issueCode: z.object({ owner }).strict(),
  recover: z
    .object({
      username: owner.shape.username,
      code: z.uuid(),
      password: z.string().min(12).max(128),
    })
    .strict(),
  schedule: z
    .object({ owner, action: z.enum(["status", "enable", "disable", "run"]) })
    .strict(),
  savePrinter: profile,
  printProfile: z.object({ kind: profile.shape.kind }).strict(),
};
const ok = z.object({ ok: z.literal(true) }).strict();
export const responses = {
  getAlignment: alignment,
  saveAlignment: ok,
  contacts: z.array(contact.required()),
  saveContact: ok,
  taxConfig: taxConfig.extend({ rates: z.array(rate) }),
  saveTax: ok,
  addRate: ok,
  issueCode: z.object({ code: z.uuid() }).strict(),
  recover: ok,
  schedule: z.object({ status: z.string() }).strict(),
  savePrinter: ok,
  printProfile: profile.nullable(),
};
export type ExtraOutputs = {
  [K in keyof typeof responses]: z.infer<(typeof responses)[K]>;
};
export const destination = z
  .object({
    state: z.string().regex(/^(0[1-9]|[12]\d|3[0-8]|9[79])$/),
    gstin: gstin.or(z.literal("")),
    address: z.string().trim().max(300),
  })
  .strict();
const amount = z.number().int().nonnegative();
export const taxes = z
  .object({
    seller: gstin,
    inclusive: z.boolean(),
    destination,
    lines: z.array(
      z
        .object({
          id: z.uuid(),
          hsn: z.string(),
          bps: amount,
          taxable: amount,
          cgst: amount,
          sgst: amount,
          igst: amount,
          total: amount,
        })
        .strict(),
    ),
  })
  .strict();
