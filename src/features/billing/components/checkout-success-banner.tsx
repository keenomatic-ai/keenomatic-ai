"use client";

import { useState } from "react";
import type { EntitlementTier } from "@/generated/prisma/enums";

export function CheckoutSuccessBanner({ tier }: { tier: EntitlementTier }) {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div className="relative rounded-lg border border-green-200 bg-green-50 p-4">
      <div className="flex items-center gap-3">
        <svg
          className="h-5 w-5 flex-shrink-0 text-green-600"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
          />
        </svg>
        <div>
          <p className="text-sm font-medium text-green-800">
            Welcome to {tier}!
          </p>
          <p className="text-sm text-green-700">
            Your subscription is active. You now have access to all {tier} features.
          </p>
        </div>
      </div>
      <button
        onClick={() => setVisible(false)}
        className="absolute right-3 top-3 text-green-500 hover:text-green-700"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
