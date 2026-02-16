// =============================================================================
// Usage Metering Service
//
// Append-only ledger for tracking resource consumption per scope.
// All timestamps use UTC for consistency across time zones.
//
// Query pattern: SUM(amount) per scope + metric within a time window.
// =============================================================================

import { db } from "@/lib/db";
import { badRequest } from "@/lib/errors";
import type { Scope } from "@/auth/scope";
import { UsageMetric } from "@/generated/prisma/enums";
import type { InputJsonValue } from "@/generated/prisma/internal/prismaNamespace";

export type { UsageMetric };

export type TimeWindow = "month" | "day";

export interface UsageRef {
  type: string;
  id: string;
}

// ---------------------------------------------------------------------------
// Record usage
// ---------------------------------------------------------------------------

/**
 * Append a usage event to the ledger. Amount must be positive.
 */
export async function recordUsage(
  scope: Scope,
  metric: UsageMetric,
  amount: number,
  ref?: UsageRef,
  metadata?: Record<string, unknown>
): Promise<void> {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw badRequest(`Invalid usage amount: ${amount} (must be a positive integer)`);
  }

  await db.usageLedger.create({
    data: {
      scopeType: scope.scopeType,
      scopeId: scope.scopeId,
      metric,
      amount,
      refType: ref?.type ?? null,
      refId: ref?.id ?? null,
      metadataJson: metadata ? (metadata as InputJsonValue) : undefined,
    },
  });
}

// ---------------------------------------------------------------------------
// Query usage within a time window
// ---------------------------------------------------------------------------

/**
 * Compute the start of a time window (UTC).
 *
 * - 'month': first day of current month at 00:00:00 UTC
 * - 'day': current day at 00:00:00 UTC
 */
function windowStart(window: TimeWindow, now: Date): Date {
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  if (window === "month") {
    d.setUTCDate(1);
  }
  return d;
}

/**
 * Get the summed usage for a scope + metric within a time window.
 *
 * All timestamps are interpreted in UTC.
 */
export async function getUsageInWindow(
  scope: Scope,
  metric: UsageMetric,
  window: TimeWindow,
  now?: Date
): Promise<number> {
  const start = windowStart(window, now ?? new Date());

  const result = await db.usageLedger.aggregate({
    where: {
      scopeType: scope.scopeType,
      scopeId: scope.scopeId,
      metric,
      occurredAt: { gte: start },
    },
    _sum: { amount: true },
  });

  return result._sum.amount ?? 0;
}
