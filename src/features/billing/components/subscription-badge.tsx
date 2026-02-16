import type { EntitlementTier } from "@/generated/prisma/enums";

const TIER_COLORS: Record<string, string> = {
  FREE: "bg-gray-100 text-gray-700",
  PRO: "bg-blue-50 text-blue-700",
};

export function SubscriptionBadge({ tier }: { tier: EntitlementTier }) {
  const color = TIER_COLORS[tier] ?? TIER_COLORS.FREE;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${color}`}
    >
      {tier}
    </span>
  );
}
