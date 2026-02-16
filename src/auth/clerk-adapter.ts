// =============================================================================
// Clerk Auth Adapter
//
// Translates Clerk's session into our internal AuthContext.
// The rest of the app never sees Clerk IDs — only internalUserId.
//
// Clerk manages sessions via httpOnly cookies. We never store session tokens
// in localStorage. All auth checks happen server-side.
//
// To swap providers: implement a new AuthAdapter and update src/auth/index.ts.
// =============================================================================

import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { unauthorized } from "@/lib/errors";
import { IdentityProvider } from "@/generated/prisma/enums";
import type { AuthAdapter, AuthContext } from "./adapter";
import { resolveOrCreateUser } from "./identity";

export class ClerkAuthAdapter implements AuthAdapter {
  async getAuthContext(): Promise<AuthContext | null> {
    const { userId: clerkUserId } = await auth();

    if (!clerkUserId) {
      return null;
    }

    return this.resolveContext(clerkUserId);
  }

  async requireAuth(): Promise<AuthContext> {
    const ctx = await this.getAuthContext();

    if (!ctx) {
      throw unauthorized();
    }

    return ctx;
  }

  /**
   * Given a Clerk user ID, resolve to internal identity and build AuthContext.
   */
  private async resolveContext(clerkUserId: string): Promise<AuthContext> {
    // Get email + verified status from Clerk
    const clerkUser = await currentUser();
    const primaryEmail = clerkUser?.emailAddresses?.find(
      (e) => e.id === clerkUser.primaryEmailAddressId
    );

    const email = primaryEmail?.emailAddress ?? undefined;
    const emailVerified = primaryEmail?.verification?.status === "verified";

    // Resolve to internal user (creates if first login)
    const { internalUserId } = await resolveOrCreateUser({
      provider: IdentityProvider.CLERK,
      providerUserId: clerkUserId,
      email,
      emailVerified,
    });

    // Update primary email if it changed
    if (email && emailVerified) {
      await db.user.update({
        where: { id: internalUserId },
        data: { primaryEmail: email.toLowerCase().trim() },
      });
    }

    // Load org context if user has memberships
    const membership = await db.membership.findFirst({
      where: { userId: internalUserId },
      orderBy: { createdAt: "desc" },
      select: { orgId: true, role: true },
    });

    return {
      internalUserId,
      email,
      orgId: membership?.orgId,
      roles: membership ? [membership.role] : undefined,
      provider: IdentityProvider.CLERK,
      providerUserId: clerkUserId,
    };
  }
}
