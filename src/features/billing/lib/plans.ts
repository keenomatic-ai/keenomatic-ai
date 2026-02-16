import { EntitlementTier } from "@/generated/prisma/enums";
import type { EntitlementLimits } from "@/auth/guards";

// ---------------------------------------------------------------------------
// Plan configuration — single source of truth for tiers, limits, and Stripe IDs
//
// Currently: FREE + PRO. Add more tiers later by extending the EntitlementTier
// enum in the Prisma schema and adding entries here.
// ---------------------------------------------------------------------------

export interface PlanConfig {
  key: EntitlementTier;
  name: string;
  description: string;
  priceMonthly: number;
  priceYearly: number;
  stripePriceIdMonthly: string | null;
  stripePriceIdYearly: string | null;
  limits: EntitlementLimits;
  features: string[];
}

export const PLANS: Record<EntitlementTier, PlanConfig> = {
  [EntitlementTier.FREE]: {
    key: EntitlementTier.FREE,
    name: "Free",
    description: "Get started with basic features",
    priceMonthly: 0,
    priceYearly: 0,
    stripePriceIdMonthly: null,
    stripePriceIdYearly: null,
    limits: {
      pdfsPerMonth: 5,
      maxPagesPerPdf: 10,
    },
    features: [
      "5 PDFs per month",
      "Up to 10 pages per PDF",
      "Basic extraction",
      "Smart summaries",
    ],
  },
  [EntitlementTier.PRO]: {
    key: EntitlementTier.PRO,
    name: "Pro",
    description: "For professionals who need more power",
    priceMonthly: 19,
    priceYearly: 190,
    stripePriceIdMonthly: process.env.STRIPE_PRO_MONTHLY_PRICE_ID ?? "",
    stripePriceIdYearly: process.env.STRIPE_PRO_YEARLY_PRICE_ID ?? "",
    limits: {
      pdfsPerMonth: 100,
      maxPagesPerPdf: 50,
    },
    features: [
      "100 PDFs per month",
      "Up to 50 pages per PDF",
      "Deep analysis & insights",
      "Full reports",
      "Priority processing",
    ],
  },
};

export function tierFromStripePriceId(priceId: string): EntitlementTier | null {
  for (const plan of Object.values(PLANS)) {
    if (
      plan.stripePriceIdMonthly === priceId ||
      plan.stripePriceIdYearly === priceId
    ) {
      return plan.key;
    }
  }
  return null;
}

export function getPricingPlans(): PlanConfig[] {
  return Object.values(PLANS).sort(
    (a, b) => a.priceMonthly - b.priceMonthly
  );
}
