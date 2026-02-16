// =============================================================================
// Identity Resolution — maps provider identity to internal user
//
// Rules:
//   1. Look up user_identities by (provider, providerUserId). If found → done.
//   2. If not found AND email is verified by provider:
//      a. Try to find existing user by primary_email (case-insensitive).
//      b. If found → link new identity to existing user (account merge).
//      c. If not found → create new user + identity.
//   3. If email is NOT verified:
//      a. Create new user + identity. Do NOT auto-link by email.
//      b. This prevents account takeover via unverified email claims.
//   4. All writes are transactional.
//   5. Unique constraint violations are handled gracefully (concurrent requests).
// =============================================================================

import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import type { IdentityProvider } from "@/generated/prisma/enums";

export interface ResolveIdentityInput {
  provider: IdentityProvider;
  providerUserId: string;
  email?: string | null;
  emailVerified?: boolean;
}

export interface ResolvedIdentity {
  internalUserId: string;
  isNewUser: boolean;
}

/**
 * Resolve an external provider identity to an internal user ID.
 * Creates user + identity records if they don't exist.
 * Links by verified email if an existing user matches.
 */
export async function resolveOrCreateUser(
  input: ResolveIdentityInput
): Promise<ResolvedIdentity> {
  const { provider, providerUserId, email, emailVerified } = input;

  // Step 1: Check if this provider identity already exists
  const existingIdentity = await db.userIdentity.findUnique({
    where: {
      provider_providerUserId: { provider, providerUserId },
    },
    select: { userId: true },
  });

  if (existingIdentity) {
    return { internalUserId: existingIdentity.userId, isNewUser: false };
  }

  // Step 2: Identity doesn't exist yet — resolve or create user
  const normalizedEmail = email?.toLowerCase().trim() ?? null;
  const canLinkByEmail = !!normalizedEmail && emailVerified === true;

  try {
    return await db.$transaction(async (tx) => {
      // Re-check inside transaction (another request may have raced)
      const raceCheck = await tx.userIdentity.findUnique({
        where: {
          provider_providerUserId: { provider, providerUserId },
        },
        select: { userId: true },
      });

      if (raceCheck) {
        return { internalUserId: raceCheck.userId, isNewUser: false };
      }

      // Try to link to existing user by verified email
      if (canLinkByEmail) {
        const existingUser = await tx.user.findFirst({
          where: {
            primaryEmail: {
              equals: normalizedEmail,
              mode: "insensitive",
            },
          },
          select: { id: true },
        });

        if (existingUser) {
          await tx.userIdentity.create({
            data: {
              userId: existingUser.id,
              provider,
              providerUserId,
              providerEmail: normalizedEmail,
              emailVerified: true,
            },
          });

          return { internalUserId: existingUser.id, isNewUser: false };
        }
      }

      // No existing user found (or email not verified) — create new
      const newUser = await tx.user.create({
        data: {
          primaryEmail: canLinkByEmail ? normalizedEmail : null,
        },
      });

      await tx.userIdentity.create({
        data: {
          userId: newUser.id,
          provider,
          providerUserId,
          providerEmail: normalizedEmail,
          emailVerified: emailVerified ?? false,
        },
      });

      return { internalUserId: newUser.id, isNewUser: true };
    });
  } catch (error: unknown) {
    // Handle unique constraint violation (concurrent request created it first)
    if (isUniqueConstraintError(error)) {
      logger.warn("Identity resolution race condition — retrying lookup", {
        provider,
        providerUserId,
      });

      const identity = await db.userIdentity.findUnique({
        where: {
          provider_providerUserId: { provider, providerUserId },
        },
        select: { userId: true },
      });

      if (identity) {
        return { internalUserId: identity.userId, isNewUser: false };
      }
    }

    throw error;
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2002"
  );
}
