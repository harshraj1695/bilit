import { z } from "zod";
export const device = z
  .object({ kind: z.enum(["receipt", "labels"]), printer: z.string().max(200) })
  .strict();
export const alignment = z
  .object({
    x: z.number().min(-10).max(10),
    y: z.number().min(-10).max(10),
    scale: z.number().min(90).max(110),
  })
  .strict();
export type Alignment = z.infer<typeof alignment>;
export const neutral: Alignment = { x: 0, y: 0, scale: 100 };
export const testCode = "LP260129";
export const deviceKey = (key: z.infer<typeof device>) =>
  "alignment:" + JSON.stringify([key.kind, key.printer]);
