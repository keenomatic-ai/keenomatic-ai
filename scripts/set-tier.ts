// =============================================================================
// Set a user's entitlement tier by email
//
// Usage:
//   pnpm set-tier                          → list all users + tiers
//   pnpm set-tier <email> free             → set to Free
//   pnpm set-tier <email> pro              → set to Pro
//
// The user must have signed in at least once (so they exist in the DB).
// =============================================================================

import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import {
  EntitlementTier,
  EntitlementStatus,
  ScopeType,
} from "../src/generated/prisma/enums.js";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const db = new PrismaClient({ adapter }) as unknown as InstanceType<
  typeof PrismaClient
>;

const TIER_LIMITS: Record<EntitlementTier, Record<string, number>> = {
  [EntitlementTier.FREE]: { pdfsPerMonth: 5, maxPagesPerPdf: 10 },
  [EntitlementTier.PRO]: { pdfsPerMonth: 100, maxPagesPerPdf: 50 },
};

const VALID_TIERS = Object.keys(TIER_LIMITS).map((t) => t.toLowerCase());

async function main() {
  const [email, tierArg] = process.argv.slice(2);

  if (!email || !tierArg) {
    console.log("\nUsage: pnpm set-tier <email> <tier>\n");
    console.log(`Tiers: ${VALID_TIERS.join(", ")}\n`);

    // List current users
    const users = await db.user.findMany({
      orderBy: { createdAt: "asc" },
    });

    if (users.length > 0) {
      console.log("Current users:\n");
      for (const u of users) {
        const ent = await db.entitlement.findUnique({
          where: {
            scopeType_scopeId: {
              scopeType: ScopeType.USER,
              scopeId: u.id,
            },
          },
        });
        const tier = ent?.tier ?? "FREE (default)";
        console.log(`  ${u.primaryEmail ?? "(no email)"} → ${tier}`);
      }
      console.log("");
    } else {
      console.log("No users in database yet. Sign up first, then run this.\n");
    }
    return;
  }

  const tier = tierArg.toUpperCase() as EntitlementTier;
  if (!TIER_LIMITS[tier]) {
    console.error(`\nInvalid tier: "${tierArg}". Use: ${VALID_TIERS.join(", ")}\n`);
    process.exit(1);
  }

  const user = await db.user.findFirst({
    where: { primaryEmail: { equals: email, mode: "insensitive" } },
  });

  if (!user) {
    console.error(`\nNo user found with email: ${email}`);
    console.error("Make sure you've signed in at least once first.\n");
    process.exit(1);
  }

  await db.entitlement.upsert({
    where: {
      scopeType_scopeId: {
        scopeType: ScopeType.USER,
        scopeId: user.id,
      },
    },
    create: {
      scopeType: ScopeType.USER,
      scopeId: user.id,
      tier,
      status: EntitlementStatus.ACTIVE,
      limitsJson: TIER_LIMITS[tier],
    },
    update: {
      tier,
      status: EntitlementStatus.ACTIVE,
      limitsJson: TIER_LIMITS[tier],
    },
  });

  console.log(`\n  ✓ ${email} → ${tier}\n`);
  console.log(`  Limits: ${JSON.stringify(TIER_LIMITS[tier])}\n`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
    await pool.end();
  });
