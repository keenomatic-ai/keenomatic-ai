// =============================================================================
// Auth barrel export
//
// This is the ONLY import the rest of the app needs for auth + authorization:
//   import { getAuth, requireAuth, requireOrgContext, ... } from "@/auth";
//
// Entitlement enforcement (usage limits, processing allowance) lives in
// @/services/entitlements — import from there, not here.
//
// To swap providers: change the adapter instantiation below.
// =============================================================================

import { ClerkAuthAdapter } from "./clerk-adapter";
import type { AuthContext, AuthAdapter } from "./adapter";

// -- Swap this line to change auth provider ----------------------------------
const adapter: AuthAdapter = new ClerkAuthAdapter();
// ---------------------------------------------------------------------------

/** Get the current auth context, or null if unauthenticated. */
export async function getAuth(): Promise<AuthContext | null> {
  return adapter.getAuthContext();
}

/** Get the current auth context, or throw 401 if unauthenticated. */
export async function requireAuth(): Promise<AuthContext> {
  return adapter.requireAuth();
}

// Re-export auth types
export type { AuthContext, AuthAdapter };

// Re-export authorization guards
export {
  requireOrgContext,
  requireRole,
  requireEntitlement,
  getEntitlement,
  getEntitlementForScope,
  hasMinimumTier,
} from "./guards";
export type { ResolvedEntitlement, EntitlementLimits } from "./guards";

// Re-export scope helper
export { actorScope } from "./scope";
export type { Scope } from "./scope";

// Re-export identity resolution
export { resolveOrCreateUser } from "./identity";
export type { ResolveIdentityInput, ResolvedIdentity } from "./identity";
