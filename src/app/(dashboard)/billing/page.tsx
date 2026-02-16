import { requireAuth } from "@/auth";
import { getDisplayEntitlement } from "@/features/billing/lib/entitlements";
import { db } from "@/lib/db";
import { EntitlementTier } from "@/generated/prisma/enums";
import { PortalButton } from "@/features/billing/components/portal-button";
import Link from "next/link";

export default async function BillingPage() {
  const actor = await requireAuth();
  const entitlement = await getDisplayEntitlement(actor);

  const user = await db.user.findUnique({
    where: { id: actor.internalUserId },
    include: { subscriptions: true },
  });

  const subscription = user?.subscriptions?.[0];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Billing</h1>
        <p className="mt-1 text-gray-500">
          Manage your subscription and billing details.
        </p>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">Current Plan</h2>
        <div className="mt-4 flex items-center justify-between">
          <div>
            <p className="text-2xl font-bold text-gray-900">
              {entitlement.tierName}
            </p>
            {subscription && (
              <p className="mt-1 text-sm text-gray-500">
                Status:{" "}
                <span className="font-medium text-gray-700">{subscription.status}</span>
                {subscription.cancelAtPeriodEnd && (
                  <span className="ml-2 text-amber-600">
                    (cancels at period end)
                  </span>
                )}
              </p>
            )}
            {subscription && (
              <p className="mt-1 text-sm text-gray-500">
                Current period ends:{" "}
                {subscription.currentPeriodEnd.toLocaleDateString()}
              </p>
            )}
          </div>
          <div className="flex gap-3">
            {entitlement.tier === EntitlementTier.FREE ? (
              <Link
                href="/pricing"
                className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
              >
                Upgrade
              </Link>
            ) : (
              <PortalButton />
            )}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">
          Plan Entitlements
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-gray-500">PDFs per Month</dt>
            <dd className="text-lg font-semibold text-gray-900">
              {entitlement.pdfsPerMonth === -1
                ? "Unlimited"
                : entitlement.pdfsPerMonth}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">Pages per PDF</dt>
            <dd className="text-lg font-semibold text-gray-900">
              {entitlement.maxPagesPerPdf === -1
                ? "Unlimited"
                : entitlement.maxPagesPerPdf}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
