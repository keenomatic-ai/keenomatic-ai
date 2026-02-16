// =============================================================================
// Authorization Guards — server-side enforcement
//
// Every guard takes an AuthContext and enforces a specific requirement.
// These are composable: chain them in route handlers and server actions.
//
// Example:
//   const actor = await requireAuth();
//   requireOrgContext(actor);
//   await requireEntitlement(actor, { minTier: "PRO" });
// =============================================================================

import { db } from "@/lib/db";
import { badRequest, forbidden } from "@/lib/errors";
import type { AuthContext } from "./adapter";
import type { Scope } from "./scope";
import { actorScope } from "./scope";
import type { MembershipRole } from "@/generated/prisma/enums";
import { EntitlementTier, EntitlementStatus } from "@/generated/prisma/enums";

// ---------------------------------------------------------------------------
// Org context guard
// ---------------------------------------------------------------------------

/**
 * Ensure the actor has an active org context.
 * Throws 400 if no orgId is set.
 */
export function requireOrgContext(
  actor: AuthContext
): asserts actor is AuthContext & { orgId: string } {
  if (!actor.orgId) {
    throw badRequest("Organization context required");
  }
}

// ---------------------------------------------------------------------------
// Role guard
// ---------------------------------------------------------------------------

const ROLE_HIERARCHY: MembershipRole[] = ["MEMBER", "ADMIN", "OWNER"];

/**
 * Ensure the actor has at least the specified role in their current org.
 * Must have orgId set (call requireOrgContext first).
 */
export function requireRole(actor: AuthContext, minimumRole: MembershipRole): void {
  if (!actor.orgId || !actor.roles?.length) {
    throw badRequest("Organization context required for role check");
  }

  const requiredLevel = ROLE_HIERARCHY.indexOf(minimumRole);
  const actualLevel = Math.max(
    ...actor.roles.map((r) => ROLE_HIERARCHY.indexOf(r))
  );

  if (actualLevel < requiredLevel) {
    throw forbidden(`Insufficient role: requires ${minimumRole}`);
  }
}

// ---------------------------------------------------------------------------
// Entitlement types
// ---------------------------------------------------------------------------

export interface EntitlementLimits {
  pdfsPerMonth?: number;
  pagesPerMonth?: number;
  tokensPerMonth?: number;
  maxPagesPerPdf?: number;
  [key: string]: number | boolean | undefined;
}

export interface ResolvedEntitlement {
  tier: EntitlementTier;
  status: EntitlementStatus;
  limits: EntitlementLimits;
  periodEnd: Date | null;
  isActive: boolean;
}

const TIER_HIERARCHY: EntitlementTier[] = [
  EntitlementTier.FREE,
  EntitlementTier.PRO,
];

const FREE_ENTITLEMENT: ResolvedEntitlement = {
  tier: EntitlementTier.FREE,
  status: EntitlementStatus.ACTIVE,
  limits: { pdfsPerMonth: 5, maxPagesPerPdf: 10 },
  periodEnd: null,
  isActive: true,
};

// ---------------------------------------------------------------------------
// Entitlement loading
// ---------------------------------------------------------------------------

/**
 * Load the effective entitlement for a specific scope.
 */
export async function getEntitlementForScope(scope: Scope): Promise<ResolvedEntitlement> {
  const ent = await db.entitlement.findUnique({
    where: {
      scopeType_scopeId: { scopeType: scope.scopeType, scopeId: scope.scopeId },
    },
  });

  if (!ent) return FREE_ENTITLEMENT;

  const isActive =
    ent.status === EntitlementStatus.ACTIVE ||
    ent.status === EntitlementStatus.TRIALING;

  if (!isActive) return FREE_ENTITLEMENT;

  return {
    tier: ent.tier,
    status: ent.status,
    limits: (ent.limitsJson as EntitlementLimits) ?? {},
    periodEnd: ent.periodEnd,
    isActive,
  };
}

/**
 * Convenience: load entitlement for an actor (derives scope automatically).
 */
export async function getEntitlement(actor: AuthContext): Promise<ResolvedEntitlement> {
  return getEntitlementForScope(actorScope(actor));
}

// ---------------------------------------------------------------------------
// Entitlement guard
// ---------------------------------------------------------------------------

/**
 * Ensure the actor's entitlement meets a minimum tier.
 */
export async function requireEntitlement(
  actor: AuthContext,
  opts: { minTier?: EntitlementTier; feature?: string }
): Promise<ResolvedEntitlement> {
  const ent = await getEntitlement(actor);

  if (opts.minTier) {
    const requiredLevel = TIER_HIERARCHY.indexOf(opts.minTier);
    const actualLevel = TIER_HIERARCHY.indexOf(ent.tier);

    if (actualLevel < requiredLevel) {
      throw forbidden(`Upgrade required: this action requires ${opts.minTier} tier`);
    }
  }

  if (opts.feature) {
    const featureValue = ent.limits[opts.feature];
    if (featureValue === false || featureValue === 0) {
      throw forbidden(`Feature not available: ${opts.feature} is not included in your plan`);
    }
  }

  return ent;
}

/**
 * Check if a tier meets a minimum without throwing.
 */
export function hasMinimumTier(
  current: EntitlementTier,
  required: EntitlementTier
): boolean {
  return TIER_HIERARCHY.indexOf(current) >= TIER_HIERARCHY.indexOf(required);
}
