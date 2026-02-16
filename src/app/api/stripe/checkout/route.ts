import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { requireAuth } from "@/auth";
import { createCheckoutSchema } from "@/lib/validate";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { tooManyRequests, toErrorResponse } from "@/lib/errors";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();

    const rl = checkRateLimit(`checkout:${actor.internalUserId}`, RATE_LIMITS.checkout);
    if (!rl.allowed) {
      throw tooManyRequests(rl.retryAfterMs);
    }

    const body = await req.json();
    const parsed = createCheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid input", details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const { priceId } = parsed.data;

    const user = await db.user.findUniqueOrThrow({
      where: { id: actor.internalUserId },
    });

    let stripeCustomerId = user.stripeCustomerId;
    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: actor.email,
        metadata: { internalUserId: actor.internalUserId },
      });
      stripeCustomerId = customer.id;
      await db.user.update({
        where: { id: user.id },
        data: { stripeCustomerId },
      });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${appUrl}/dashboard?checkout=success`,
      cancel_url: `${appUrl}/pricing?checkout=cancel`,
      metadata: { userId: user.id },
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    return toErrorResponse(err);
  }
}
