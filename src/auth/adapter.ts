// =============================================================================
// Auth Adapter — provider-agnostic interface
//
// The rest of the application depends ONLY on AuthContext and AuthAdapter.
// To swap providers (Clerk → Auth0/Cognito/custom):
//   1. Implement a new AuthAdapter
//   2. Update the barrel export in src/auth/index.ts
//   3. Run identity migration to link existing users via user_identities
//   4. Users must re-login (sessions can't migrate across providers)
// =============================================================================

import type { IdentityProvider, MembershipRole } from "@/generated/prisma/enums";

/**
 * Resolved identity context for the current request.
 * Every downstream function receives this — never raw provider IDs.
 */
export interface AuthContext {
  /** Internal user ID (users.id). This is the ONLY ID the app should use. */
  internalUserId: string;
  /** User's primary email, if known */
  email?: string;
  /** Current org context, if the user has selected one */
  orgId?: string;
  /** User's role within the current org */
  roles?: MembershipRole[];
  /** Which auth provider authenticated this request */
  provider: IdentityProvider;
  /** The provider's user ID (for debugging/audit only — never use for data access) */
  providerUserId: string;
}

/**
 * AuthAdapter — pluggable interface that each auth provider implements.
 *
 * Responsibilities:
 *   - Read the current session/token from the request (httpOnly cookies, headers)
 *   - Resolve the provider user to an internal user via identity resolution
 *   - Return a fully-populated AuthContext
 *
 * Implementations MUST NOT expose provider-specific details beyond AuthContext.
 */
export interface AuthAdapter {
  /**
   * Attempt to resolve the current request's auth context.
   * Returns null if no valid session exists (unauthenticated).
   */
  getAuthContext(): Promise<AuthContext | null>;

  /**
   * Resolve auth context or throw a 401-equivalent error.
   * Use this in server components, route handlers, and server actions
   * that require authentication.
   */
  requireAuth(): Promise<AuthContext>;
}
