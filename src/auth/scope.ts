// =============================================================================
// Scope — single source of truth for user/org scoping
//
// Every "owned" DB entity (documents, usage, entitlements) uses this to
// determine the tenant boundary. Import actorScope() everywhere instead of
// inlining scope derivation logic.
// =============================================================================

import { ScopeType } from "@/generated/prisma/enums";
import type { AuthContext } from "./adapter";

export interface Scope {
  scopeType: ScopeType;
  scopeId: string;
}

/**
 * Derive the data-access scope from an AuthContext.
 *
 * Rules:
 *   - If actor.orgId exists → ORG scope (data belongs to the org)
 *   - Otherwise → USER scope (data belongs to the individual)
 */
export function actorScope(actor: AuthContext): Scope {
  if (actor.orgId) {
    return { scopeType: ScopeType.ORG, scopeId: actor.orgId };
  }
  return { scopeType: ScopeType.USER, scopeId: actor.internalUserId };
}
