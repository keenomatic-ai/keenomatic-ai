import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { requireAuth } from "@/auth";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { tooManyRequests, badRequest, toErrorResponse } from "@/lib/errors";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();

    const rl = checkRateLimit(`portal:${actor.internalUserId}`, RATE_LIMITS.checkout);
    if (!rl.allowed) {
      throw tooManyRequests(rl.retryAfterMs);
    }

    const user = await db.user.findUnique({
      where: { id: actor.internalUserId },
    });
    if (!user?.stripeCustomerId) {
      throw badRequest("No billing account found. Please subscribe first.");
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    let returnUrl = `${appUrl}/billing`;

    try {
      const body = await req.json();
      if (body.returnUrl && typeof body.returnUrl === "string") {
        returnUrl = body.returnUrl;
      }
    } catch {
      // empty body is fine
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: returnUrl,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    return toErrorResponse(err);
  }
}
