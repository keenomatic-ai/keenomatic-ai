// =============================================================================
// Billing-specific entitlement helpers for UI display
//
// The canonical entitlement check lives in src/auth/guards.ts.
// This file provides a display-friendly shape for billing UI pages.
// =============================================================================

import { EntitlementTier } from "@/generated/prisma/enums";
import { getEntitlement } from "@/auth";
import type { AuthContext } from "@/auth";
import { PLANS } from "./plans";

export interface DisplayEntitlement {
  tier: EntitlementTier;
  tierName: string;
  isActive: boolean;
  pdfsPerMonth: number;
  maxPagesPerPdf: number;
  features: string[];
}

export async function getDisplayEntitlement(
  actor: AuthContext
): Promise<DisplayEntitlement> {
  const ent = await getEntitlement(actor);
  const planConfig = PLANS[ent.tier];

  return {
    tier: ent.tier,
    tierName: planConfig.name,
    isActive: ent.isActive,
    pdfsPerMonth: (ent.limits.pdfsPerMonth as number) ?? planConfig.limits.pdfsPerMonth ?? 5,
    maxPagesPerPdf: (ent.limits.maxPagesPerPdf as number) ?? planConfig.limits.maxPagesPerPdf ?? 10,
    features: planConfig.features,
  };
}
