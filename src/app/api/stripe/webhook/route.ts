import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { tierFromStripePriceId, PLANS } from "@/features/billing/lib/plans";
import { logAuditEvent } from "@/services/audit";
import {
  EntitlementTier,
  EntitlementStatus,
  ScopeType,
  SubscriptionStatus,
} from "@/generated/prisma/enums";
import type { InputJsonValue } from "@/generated/prisma/internal/prismaNamespace";

export const dynamic = "force-dynamic";

const RELEVANT_EVENTS = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.payment_succeeded",
  "invoice.payment_failed",
]);

export async function POST(req: NextRequest) {
  let event: Stripe.Event;

  try {
    const body = await req.text();
    const signature = req.headers.get("stripe-signature");

    if (!signature) {
      return NextResponse.json(
        { error: "Missing stripe-signature header" },
        { status: 400 }
      );
    }

    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      logger.error("STRIPE_WEBHOOK_SECRET not configured");
      return NextResponse.json(
        { error: { code: "INTERNAL_ERROR", message: "Webhook secret not configured" } },
        { status: 500 }
      );
    }

    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error("Webhook signature verification failed", err);
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: `Signature verification failed: ${message}` } },
      { status: 400 }
    );
  }

  if (!RELEVANT_EVENTS.has(event.type)) {
    return NextResponse.json({ received: true });
  }

  const existing = await db.processedWebhookEvent.findUnique({
    where: { stripeEventId: event.id },
  });

  if (existing) {
    return NextResponse.json({ received: true, deduplicated: true });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(
          event.data.object as Stripe.Checkout.Session
        );
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await handleSubscriptionUpsert(
          event.data.object as Stripe.Subscription
        );
        break;
      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(
          event.data.object as Stripe.Subscription
        );
        break;
      case "invoice.payment_failed":
        await handlePaymentFailed(event.data.object as Stripe.Invoice);
        break;
      default:
        break;
    }

    await db.processedWebhookEvent.create({
      data: { stripeEventId: event.id, eventType: event.type },
    });
  } catch (err) {
    logger.error(`Webhook handler failed for ${event.type}`, err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Webhook handler failed" } },
      { status: 500 }
    );
  }

  return NextResponse.json({ received: true });
}

// ---------------------------------------------------------------------------
// Handlers — all use internal user IDs, never provider IDs
// ---------------------------------------------------------------------------

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (session.mode !== "subscription" || !session.subscription) return;

  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id;
  if (!customerId) return;

  // userId in metadata is the internal user ID
  const userId = session.metadata?.userId;
  if (!userId) return;

  await db.user.update({
    where: { id: userId },
    data: { stripeCustomerId: customerId },
  });
}

async function handleSubscriptionUpsert(subscription: Stripe.Subscription) {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  const user = await db.user.findUnique({
    where: { stripeCustomerId: customerId },
  });
  if (!user) {
    logger.warn("No user found for Stripe customer", { customerId });
    return;
  }

  const firstItem = subscription.items.data[0];
  const priceId = firstItem?.price?.id;
  if (!priceId) return;

  const periodStart = firstItem.current_period_start;
  const periodEnd = firstItem.current_period_end;

  const status = mapStripeStatus(subscription.status);
  const tier = tierFromStripePriceId(priceId) ?? EntitlementTier.FREE;
  const planConfig = PLANS[tier];

  await db.subscription.upsert({
    where: { stripeSubscriptionId: subscription.id },
    create: {
      userId: user.id,
      stripeSubscriptionId: subscription.id,
      stripePriceId: priceId,
      status,
      currentPeriodStart: new Date(periodStart * 1000),
      currentPeriodEnd: new Date(periodEnd * 1000),
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
    update: {
      stripePriceId: priceId,
      status,
      currentPeriodStart: new Date(periodStart * 1000),
      currentPeriodEnd: new Date(periodEnd * 1000),
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
  });

  // Entitlement scoped to USER for individual subscriptions
  const entStatus = mapToEntitlementStatus(status);

  await db.entitlement.upsert({
    where: {
      scopeType_scopeId: { scopeType: ScopeType.USER, scopeId: user.id },
    },
    create: {
      scopeType: ScopeType.USER,
      scopeId: user.id,
      tier,
      status: entStatus,
      periodEnd: new Date(periodEnd * 1000),
      limitsJson: planConfig.limits as InputJsonValue,
    },
    update: {
      tier,
      status: entStatus,
      periodEnd: new Date(periodEnd * 1000),
      limitsJson: planConfig.limits as InputJsonValue,
    },
  });

  await logAuditEvent(
    { internalUserId: user.id },
    "subscription.upsert",
    { stripeSubscriptionId: subscription.id, tier, status: status as string, priceId }
  );
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  const user = await db.user.findUnique({
    where: { stripeCustomerId: customerId },
  });
  if (!user) return;

  await db.subscription
    .update({
      where: { stripeSubscriptionId: subscription.id },
      data: { status: SubscriptionStatus.CANCELED },
    })
    .catch(() => {});

  const freePlan = PLANS[EntitlementTier.FREE];
  await db.entitlement.upsert({
    where: {
      scopeType_scopeId: { scopeType: ScopeType.USER, scopeId: user.id },
    },
    create: {
      scopeType: ScopeType.USER,
      scopeId: user.id,
      tier: EntitlementTier.FREE,
      status: EntitlementStatus.ACTIVE,
      limitsJson: freePlan.limits as InputJsonValue,
    },
    update: {
      tier: EntitlementTier.FREE,
      status: EntitlementStatus.ACTIVE,
      periodEnd: null,
      limitsJson: freePlan.limits as InputJsonValue,
    },
  });

  await logAuditEvent(
    { internalUserId: user.id },
    "subscription.deleted",
    { stripeSubscriptionId: subscription.id }
  );
}

async function handlePaymentFailed(invoice: Stripe.Invoice) {
  const customerId =
    typeof invoice.customer === "string"
      ? invoice.customer
      : invoice.customer?.id;
  if (!customerId) return;

  const user = await db.user.findUnique({
    where: { stripeCustomerId: customerId },
  });
  if (!user) return;

  await logAuditEvent(
    { internalUserId: user.id },
    "payment.failed",
    { invoiceId: invoice.id }
  );
}

// ---------------------------------------------------------------------------
// Status mappers
// ---------------------------------------------------------------------------

function mapStripeStatus(
  status: Stripe.Subscription.Status
): SubscriptionStatus {
  const map: Record<string, SubscriptionStatus> = {
    active: SubscriptionStatus.ACTIVE,
    trialing: SubscriptionStatus.TRIALING,
    past_due: SubscriptionStatus.PAST_DUE,
    canceled: SubscriptionStatus.CANCELED,
    unpaid: SubscriptionStatus.UNPAID,
    incomplete: SubscriptionStatus.INCOMPLETE,
    incomplete_expired: SubscriptionStatus.INCOMPLETE_EXPIRED,
    paused: SubscriptionStatus.PAUSED,
  };
  return map[status] ?? SubscriptionStatus.INCOMPLETE;
}

function mapToEntitlementStatus(subStatus: SubscriptionStatus): EntitlementStatus {
  const map: Record<string, EntitlementStatus> = {
    ACTIVE: EntitlementStatus.ACTIVE,
    TRIALING: EntitlementStatus.TRIALING,
    PAST_DUE: EntitlementStatus.PAST_DUE,
    CANCELED: EntitlementStatus.CANCELED,
  };
  return map[subStatus] ?? EntitlementStatus.CANCELED;
}
