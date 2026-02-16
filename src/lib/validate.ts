// =============================================================================
// Shared Zod validation schemas for API inputs
//
// Route handlers import these and call .safeParse() before calling services.
// =============================================================================

import { z } from "zod";

/** POST /api/stripe/checkout */
export const createCheckoutSchema = z.object({
  priceId: z.string().min(1, "Price ID is required"),
  billingPeriod: z.enum(["monthly", "yearly"]).default("monthly"),
});
export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;

/** POST /api/stripe/portal */
export const createPortalSchema = z.object({
  returnUrl: z.string().url().optional(),
});
export type CreatePortalInput = z.infer<typeof createPortalSchema>;

/** POST /api/documents */
export const createDocumentSchema = z.object({
  title: z.string().min(1).max(500),
});
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
