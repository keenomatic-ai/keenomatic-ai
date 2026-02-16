// =============================================================================
// Seed Script — verifies config and optionally creates a test Pro user
//
// Usage:  pnpm db:seed
//
// Safe to run multiple times (upserts).
// =============================================================================

import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const db = new PrismaClient({ adapter }) as unknown as InstanceType<
  typeof PrismaClient
>;

async function main() {
  // 1. Verify DB connection
  console.log("\n=== Database Connection ===\n");
  try {
    await db.$queryRaw`SELECT 1`;
    console.log("  ✓ Connected to database\n");
  } catch (error) {
    console.error("  ✗ Cannot connect to database:", error);
    process.exit(1);
  }

  // 2. Stripe config check
  console.log("=== Stripe Configuration ===\n");
  const stripeKeys = ["STRIPE_PRO_MONTHLY_PRICE_ID", "STRIPE_PRO_YEARLY_PRICE_ID"];
  let warnings = 0;
  for (const key of stripeKeys) {
    const val = process.env[key];
    if (!val) {
      console.warn(`  ⚠ ${key} not set`);
      warnings++;
    } else {
      console.log(`  ✓ ${key} = ${val.slice(0, 24)}...`);
    }
  }
  if (warnings > 0) {
    console.warn(`\n  ${warnings} price ID(s) missing — Stripe checkout won't work yet.`);
  }

  // 3. AI config check
  console.log("\n=== AI Configuration ===\n");
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "") {
    console.log("  ✓ OPENAI_API_KEY is set");
  } else {
    console.warn("  ⚠ OPENAI_API_KEY not set — AI features disabled");
  }

  // 4. Summary
  const counts = {
    users: await db.user.count(),
    identities: await db.userIdentity.count(),
    subscriptions: await db.subscription.count(),
    entitlements: await db.entitlement.count(),
  };

  console.log("\n=== Database Summary ===\n");
  console.log(`  Users:         ${counts.users}`);
  console.log(`  Identities:    ${counts.identities}`);
  console.log(`  Subscriptions: ${counts.subscriptions}`);
  console.log(`  Entitlements:  ${counts.entitlements}`);

  console.log("\n=== Testing Different Tiers ===\n");
  console.log("  1. Sign up at http://localhost:3000/sign-up");
  console.log("  2. Promote to Pro:  pnpm set-tier <email> pro");
  console.log("  3. Demote to Free:  pnpm set-tier <email> free");
  console.log("  4. List all users:  pnpm set-tier\n");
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
