// =============================================================================
// Entitlement Limit Enforcement Service
//
// Sits between auth guards (which check tier/status) and the usage ledger.
// This service answers: "can this scope perform N more units of metric X?"
// =============================================================================

import type { Scope } from "@/auth/scope";
import type { ResolvedEntitlement, EntitlementLimits } from "@/auth/guards";
import { getEntitlementForScope } from "@/auth/guards";
import { AppError, forbidden, paymentRequired } from "@/lib/errors";
import { getUsageInWindow, type TimeWindow } from "./usage";
import { UsageMetric } from "@/generated/prisma/enums";

// Re-export AppError so callers can catch it uniformly
export { AppError };

// ---------------------------------------------------------------------------
// Metric → limit key mapping
// ---------------------------------------------------------------------------

const METRIC_TO_LIMIT_KEY: Record<UsageMetric, keyof EntitlementLimits> = {
  [UsageMetric.PDFS_PROCESSED]: "pdfsPerMonth",
  [UsageMetric.PAGES_PROCESSED]: "pagesPerMonth",
  [UsageMetric.TOKENS_USED]: "tokensPerMonth",
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Assert the entitlement has an active or trialing status.
 */
export function assertActiveSubscription(ent: ResolvedEntitlement): void {
  if (!ent.isActive) {
    throw forbidden("Subscription is not active. Please renew or upgrade your plan.");
  }
}

/**
 * Read a numeric limit from the entitlement's limitsJson.
 * Returns null if absent/undefined (meaning unlimited).
 */
export function getLimit(ent: ResolvedEntitlement, key: string): number | null {
  const val = ent.limits[key];
  if (val === undefined || val === null) return null;
  if (typeof val === "number") return val;
  return null;
}

/**
 * Assert that recording `incrementAmount` more units of `metric` would not
 * exceed the scope's limit for the current billing window.
 */
export async function assertWithinLimit(
  scope: Scope,
  ent: ResolvedEntitlement,
  metric: UsageMetric,
  incrementAmount: number,
  window: TimeWindow = "month"
): Promise<void> {
  const limitKey = METRIC_TO_LIMIT_KEY[metric];
  if (!limitKey) return;

  const limit = getLimit(ent, limitKey as string);
  if (limit === null) return;

  const current = await getUsageInWindow(scope, metric, window);

  if (current + incrementAmount > limit) {
    throw paymentRequired(
      `Usage limit exceeded for ${limitKey}: ${current}/${limit} used, ` +
        `attempted to add ${incrementAmount}. Please upgrade your plan.`,
      { metric, limitKey, current, limit, attempted: incrementAmount }
    );
  }
}

// ---------------------------------------------------------------------------
// Processing allowance — convenience for document processing pipeline
// ---------------------------------------------------------------------------

export interface ProcessingAllowanceResult {
  ent: ResolvedEntitlement;
  scope: Scope;
}

/**
 * Can this scope process documents right now?
 *
 * Verifies: active subscription + within PDF/page limits.
 */
export async function requireProcessingAllowance(
  scope: Scope,
  opts: { pdfs?: number; pages?: number } = {}
): Promise<ProcessingAllowanceResult> {
  const ent = await getEntitlementForScope(scope);

  assertActiveSubscription(ent);

  const pdfs = opts.pdfs ?? 1;
  if (pdfs > 0) {
    await assertWithinLimit(scope, ent, UsageMetric.PDFS_PROCESSED, pdfs);
  }

  const pages = opts.pages ?? 0;
  if (pages > 0) {
    await assertWithinLimit(scope, ent, UsageMetric.PAGES_PROCESSED, pages);
  }

  return { ent, scope };
}
