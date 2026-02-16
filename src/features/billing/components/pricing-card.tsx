"use client";

import { useState } from "react";
import { useIsSignedIn } from "@/auth/client";
import type { PlanConfig } from "@/features/billing/lib/plans";

export function PricingCard({ plan }: { plan: PlanConfig }) {
  const isSignedIn = useIsSignedIn();
  const [loading, setLoading] = useState(false);
  const isFree = plan.priceMonthly === 0;
  const isPro = plan.key === "PRO";

  async function handleCheckout() {
    if (!isSignedIn) {
      window.location.href = "/sign-up";
      return;
    }
    if (isFree) {
      window.location.href = "/dashboard";
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priceId: plan.stripePriceIdMonthly,
          billingPeriod: "monthly",
        }),
      });

      if (!res.ok) {
        const body = await res.json();
        const message = body?.error?.message ?? body?.error ?? "Failed to create checkout session";
        throw new Error(typeof message === "string" ? message : "Failed to create checkout session");
      }

      const { url } = await res.json();
      window.location.href = url;
    } catch (err) {
      console.error("Checkout error:", err);
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      alert(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className={`relative flex flex-col rounded-lg border bg-white p-8 shadow-sm ${
        isPro ? "border-gray-900 ring-1 ring-gray-900" : "border-gray-200"
      }`}
    >
      {isPro && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gray-900 px-3 py-1 text-xs font-medium text-white">
          Recommended
        </span>
      )}

      <h3 className="text-lg font-semibold text-gray-900">{plan.name}</h3>
      <p className="mt-2 text-sm text-gray-500">{plan.description}</p>

      <div className="mt-6">
        <span className="text-4xl font-bold text-gray-900">
          ${plan.priceMonthly}
        </span>
        {!isFree && <span className="text-gray-500">/month</span>}
      </div>

      <ul className="mt-8 flex-1 space-y-3">
        {plan.features.map((feature) => (
          <li
            key={feature}
            className="flex items-center gap-2 text-sm text-gray-600"
          >
            <CheckIcon />
            {feature}
          </li>
        ))}
      </ul>

      <button
        onClick={handleCheckout}
        disabled={loading}
        className={`mt-8 w-full rounded-md px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-50 ${
          isPro
            ? "bg-gray-900 text-white hover:bg-gray-800"
            : "border border-gray-300 text-gray-700 hover:bg-gray-50"
        }`}
      >
        {loading ? "Loading..." : isFree ? "Get Started" : "Subscribe"}
      </button>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-4 w-4 flex-shrink-0 text-green-500"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}
